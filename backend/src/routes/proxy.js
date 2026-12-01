const express = require('express');
const { cacheHitsTotal, cacheMissesTotal } = require('../metrics');

const router = express.Router();

// Simple in-memory TTL cache for Open Library responses
const cache = new Map();
const TTL_MS = 15 * 60 * 1000; // 15 minutes TTL
const OPEN_LIBRARY_TIMEOUT_MS = 8000; // 8 seconds timeout
const USER_AGENT = 'TheLibraryStuff/1.0 (Personal Virtual Bookshelf)';

function getCached(key) {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.timestamp < TTL_MS) {
    return entry.data;
  }
  if (entry) {
    cache.delete(key);
  }
  return null;
}

async function fetchFromOpenLibrary(url) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), OPEN_LIBRARY_TIMEOUT_MS);

  try {
    const upstreamRes = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    return upstreamRes;
  } finally {
    clearTimeout(timeoutId);
  }
}

function handleUpstreamFailure(err, res, fallbackMessage) {
  if (err && err.name === 'AbortError') {
    return res.status(502).json({
      error: 'Open Library is taking too long to respond. Please try again in a moment.',
    });
  }
  console.error(fallbackMessage, err);
  return res.status(502).json({
    error: fallbackMessage,
  });
}

// GET /api/search?q=harry+potter&limit=15
router.get('/search', async (req, res) => {
  const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!query) {
    return res.status(400).json({ error: 'Query parameter "q" is required' });
  }

  const parsedLimit = parseInt(req.query.limit, 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 20) : 15;

  const cacheKey = `search:${query.toLowerCase()}:${limit}`;
  const cached = getCached(cacheKey);

  if (cached) {
    cacheHitsTotal.inc();
    return res.json({ cached: true, ...cached });
  }

  cacheMissesTotal.inc();

  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=${limit}`;
    const upstreamRes = await fetchFromOpenLibrary(url);

    if (upstreamRes.status === 429) {
      return res.status(502).json({
        error: 'Open Library is temporarily rate-limiting requests. Please wait a few seconds and try again.',
      });
    }

    if (!upstreamRes.ok) {
      return res.status(502).json({
        error: 'Open Library returned an unexpected error. Please try again shortly.',
      });
    }

    const data = await upstreamRes.json();
    const formatted = {
      docs: (data.docs || []).map((doc) => ({
        key: doc.key,
        title: doc.title,
        author_name: doc.author_name || ['Unknown'],
        first_publish_year: doc.first_publish_year,
        cover_i: doc.cover_i,
        isbn: Array.isArray(doc.isbn) ? doc.isbn[0] : doc.isbn || null,
        number_of_pages_median: doc.number_of_pages_median || 200,
      })),
      total: data.numFound || 0,
    };

    cache.set(cacheKey, { timestamp: Date.now(), data: formatted });
    return res.json({ cached: false, ...formatted });
  } catch (err) {
    return handleUpstreamFailure(err, res, 'Unable to reach Open Library right now. Please try again.');
  }
});

// GET /api/trending
router.get('/trending', async (req, res) => {
  const cacheKey = 'trending:books';
  const cached = getCached(cacheKey);

  if (cached) {
    cacheHitsTotal.inc();
    return res.json({ cached: true, ...cached });
  }

  cacheMissesTotal.inc();

  try {
    const url = 'https://openlibrary.org/trending/daily.json?limit=12';
    const upstreamRes = await fetchFromOpenLibrary(url);

    if (upstreamRes.status === 429) {
      return res.status(502).json({
        error: 'Open Library is temporarily rate-limiting requests. Please try again shortly.',
      });
    }

    if (!upstreamRes.ok) {
      return res.status(502).json({ error: 'Unable to load popular books from Open Library.' });
    }

    const data = await upstreamRes.json();
    const formatted = {
      works: (data.works || []).slice(0, 12).map((w) => ({
        key: w.key,
        title: w.title,
        author_name: w.author_name || ['Unknown Author'],
        cover_i: w.cover_i,
        first_publish_year: w.first_publish_year,
      })),
    };

    cache.set(cacheKey, { timestamp: Date.now(), data: formatted });
    return res.json({ cached: false, ...formatted });
  } catch (err) {
    return handleUpstreamFailure(err, res, 'Failed to fetch popular books from Open Library.');
  }
});

// GET /api/book/:workId - Proxy Open Library work details
router.get('/book/:workId', async (req, res) => {
  const rawWorkId = req.params.workId || '';
  const workId = rawWorkId.replace(/^\/works\//, '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!workId) {
    return res.status(400).json({ error: 'Valid workId is required' });
  }

  const cacheKey = `book:${workId}`;
  const cached = getCached(cacheKey);

  if (cached) {
    cacheHitsTotal.inc();
    return res.json({ cached: true, ...cached });
  }

  cacheMissesTotal.inc();

  try {
    const url = `https://openlibrary.org/works/${encodeURIComponent(workId)}.json`;
    const upstreamRes = await fetchFromOpenLibrary(url);

    if (upstreamRes.status === 404) {
      return res.status(404).json({ error: 'Book details not found on Open Library.' });
    }

    if (upstreamRes.status === 429) {
      return res.status(502).json({
        error: 'Open Library is temporarily rate-limiting requests. Please wait a moment and try again.',
      });
    }

    if (!upstreamRes.ok) {
      return res.status(502).json({ error: 'Failed to load book details from Open Library.' });
    }

    const data = await upstreamRes.json();
    const description =
      typeof data.description === 'string'
        ? data.description
        : data.description && typeof data.description.value === 'string'
        ? data.description.value
        : '';

    const formatted = {
      key: data.key || `/works/${workId}`,
      workId,
      title: data.title || '',
      description,
      subjects: Array.isArray(data.subjects) ? data.subjects.slice(0, 12) : [],
      covers: Array.isArray(data.covers) ? data.covers : [],
    };

    cache.set(cacheKey, { timestamp: Date.now(), data: formatted });
    return res.json({ cached: false, ...formatted });
  } catch (err) {
    return handleUpstreamFailure(err, res, 'Failed to fetch book details from Open Library.');
  }
});

module.exports = router;
module.exports._clearCache = () => cache.clear();

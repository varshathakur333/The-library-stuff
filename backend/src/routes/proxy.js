const express = require('express');
const { cacheHitsTotal, cacheMissesTotal } = require('../metrics');

const router = express.Router();

// Simple in-memory LRU-like TTL cache for Open Library responses
const cache = new Map();
const TTL_MS = 15 * 60 * 1000; // 15 minutes TTL

// GET /api/proxy/search?q=harry+potter
router.get('/search', async (req, res) => {
  const query = req.query.q;
  if (!query) {
    return res.status(400).json({ error: 'Query parameter "q" is required' });
  }

  const cacheKey = `search:${query.toLowerCase().trim()}`;
  const cached = cache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < TTL_MS) {
    cacheHitsTotal.inc();
    return res.json({ cached: true, ...cached.data });
  }

  cacheMissesTotal.inc();

  try {
    const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(query)}&limit=15`;
    const upstreamRes = await fetch(url, { headers: { 'User-Agent': 'TheLibraryStuff/1.0 (academic cloud project)' } });

    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status).json({ error: 'Upstream Open Library error' });
    }

    const data = await upstreamRes.json();
    const formatted = {
      docs: (data.docs || []).map((doc) => ({
        key: doc.key,
        title: doc.title,
        author_name: doc.author_name || ['Unknown'],
        first_publish_year: doc.first_publish_year,
        cover_i: doc.cover_i,
        number_of_pages_median: doc.number_of_pages_median || 200,
      })),
      total: data.numFound || 0,
    };

    cache.set(cacheKey, { timestamp: Date.now(), data: formatted });
    res.json({ cached: false, ...formatted });
  } catch (err) {
    console.error('Proxy search error:', err);
    res.status(502).json({ error: 'Failed to reach Open Library' });
  }
});

// GET /api/proxy/trending
router.get('/trending', async (req, res) => {
  const cacheKey = 'trending:books';
  const cached = cache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < TTL_MS) {
    cacheHitsTotal.inc();
    return res.json({ cached: true, ...cached.data });
  }

  cacheMissesTotal.inc();

  try {
    const url = 'https://openlibrary.org/trending/daily.json?limit=12';
    const upstreamRes = await fetch(url, { headers: { 'User-Agent': 'TheLibraryStuff/1.0' } });

    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status).json({ error: 'Upstream Open Library error' });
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
    res.json({ cached: false, ...formatted });
  } catch (err) {
    console.error('Trending fetch error:', err);
    res.status(502).json({ error: 'Failed to fetch trending books' });
  }
});

module.exports = router;

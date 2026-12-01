// All API fetch calls (relative /api/... URLs only; JWT passed in memory via caller)

const searchCache = new Map();
const bookCache = new Map();
let trendingCache = null;

export function stripWorkPrefix(keyOrId) {
  if (!keyOrId) return '';
  return String(keyOrId).replace(/^\/works\//, '').trim();
}

export function mapSearchBook(doc) {
  const workId = stripWorkPrefix(doc.key || doc.bookId);
  const authors = Array.isArray(doc.author_name)
    ? doc.author_name
    : doc.authors
    ? doc.authors
    : [doc.author || 'Unknown Author'];

  return {
    key: doc.key || `/works/${workId}`,
    bookId: workId,
    title: doc.title || 'Untitled',
    authors,
    authorText: authors.join(', '),
    year: doc.first_publish_year || doc.year || null,
    coverId: doc.cover_i || doc.coverId || null,
    isbn: Array.isArray(doc.isbn) ? doc.isbn[0] : doc.isbn || null,
    totalPages: Number(doc.number_of_pages_median || doc.totalPages || 250),
  };
}

export function getCoverUrl(book, size = 'M') {
  if (!book) return null;
  if (book.coverUrl) {
    return size === 'L' ? book.coverUrl.replace('-M.jpg', '-L.jpg') : book.coverUrl;
  }
  const coverId = book.coverId || book.cover_i;
  if (coverId) {
    return `https://covers.openlibrary.org/b/id/${coverId}-${size}.jpg`;
  }
  const isbn = Array.isArray(book.isbn) ? book.isbn[0] : book.isbn;
  if (isbn) {
    return `https://covers.openlibrary.org/b/isbn/${isbn}-${size}.jpg`;
  }
  return null;
}

export function buildShelfPayload(book, shelfTarget) {
  const bookId = stripWorkPrefix(book.bookId || book.key) || `book_${Date.now()}`;
  const author =
    book.authorText ||
    book.author ||
    (Array.isArray(book.authors) ? book.authors.join(', ') : 'Unknown Author');

  const payload = {
    bookId,
    title: book.title || 'Untitled',
    author,
    coverUrl: getCoverUrl(book, 'M') || '',
    totalPages: Number(book.totalPages || 250),
  };

  if (shelfTarget === 'owned') {
    payload.owned = true;
  } else if (shelfTarget === 'wishlist') {
    payload.wishlist = true;
  } else if (shelfTarget === 'favorite') {
    payload.favorite = true;
  } else {
    payload.status = shelfTarget;
  }

  return payload;
}

async function parseErrorMessage(res, fallback) {
  try {
    const data = await res.json();
    return data.error || fallback;
  } catch {
    return fallback;
  }
}

export async function searchBooks(query, limit = 15, { signal } = {}) {
  const trimmed = (query || '').trim();
  if (!trimmed) return { books: [], total: 0 };

  const cacheKey = `${trimmed.toLowerCase()}:${limit}`;
  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey);
  }

  const res = await fetch(
    `/api/search?q=${encodeURIComponent(trimmed)}&limit=${encodeURIComponent(limit)}`,
    { signal }
  );

  if (!res.ok) {
    const msg = await parseErrorMessage(
      res,
      'Search is temporarily unavailable. Please try again in a moment.'
    );
    throw new Error(msg);
  }

  const data = await res.json();
  const result = {
    books: (data.docs || []).map(mapSearchBook),
    total: data.total || 0,
  };
  searchCache.set(cacheKey, result);
  return result;
}

export async function getBookDetails(workId) {
  const cleanId = stripWorkPrefix(workId);
  if (!cleanId) return null;

  if (bookCache.has(cleanId)) {
    return bookCache.get(cleanId);
  }

  const res = await fetch(`/api/book/${encodeURIComponent(cleanId)}`);
  if (!res.ok) {
    const msg = await parseErrorMessage(res, 'Could not load extra book details right now.');
    throw new Error(msg);
  }

  const data = await res.json();
  bookCache.set(cleanId, data);
  return data;
}

export async function getTrendingBooks() {
  if (trendingCache) return trendingCache;

  const res = await fetch('/api/trending');
  if (!res.ok) {
    const msg = await parseErrorMessage(res, 'Unable to load popular books right now.');
    throw new Error(msg);
  }
  const data = await res.json();
  trendingCache = (data.works || []).map(mapSearchBook);
  return trendingCache;
}

export async function loginUser({ email, password }) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Authentication failed');
  }
  return data;
}

export async function registerUser({ email, password, name }) {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, name }),
  });
  const data = await res.json();
  if (!res.ok || !data.token) {
    throw new Error(data.error || 'Registration failed');
  }
  return data;
}

export async function fetchCurrentUser(token) {
  const res = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Session expired');
  return res.json();
}

export async function fetchShelf(token) {
  const res = await fetch('/api/shelf', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to fetch shelf entries');
  const data = await res.json();
  return data.entries || [];
}

export async function saveShelfEntry(token, payload) {
  const res = await fetch('/api/shelf', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update shelf entry');
  return data.entry;
}

export async function patchShelfEntry(token, shelfEntryId, updates) {
  const res = await fetch(`/api/shelf/${encodeURIComponent(shelfEntryId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(updates),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Failed to update shelf entry');
  return data.entry;
}

export async function deleteShelfEntry(token, shelfEntryId) {
  const res = await fetch(`/api/shelf/${encodeURIComponent(shelfEntryId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Failed to remove book from shelf');
  return res.json();
}

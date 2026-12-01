const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/index');
const proxyRouter = require('../src/routes/proxy');

function startServer() {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
}

test('Proxy search enforces q, passes limit/User-Agent, formats docs, and caches', async () => {
  proxyRouter._clearCache();
  const originalFetch = global.fetch;
  const seenRequests = [];

  global.fetch = async (url, options = {}) => {
    if (String(url).startsWith('http://127.0.0.1')) {
      return originalFetch(url, options);
    }
    seenRequests.push({ url: String(url), options });
    return {
      ok: true,
      status: 200,
      json: async () => ({
        numFound: 1,
        docs: [
          {
            key: '/works/OL82563W',
            title: 'The Hobbit',
            author_name: ['J.R.R. Tolkien'],
            first_publish_year: 1937,
            cover_i: 6979861,
            isbn: ['9780547928227'],
            number_of_pages_median: 310,
          },
        ],
      }),
    };
  };

  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // Missing q -> 400
    const badRes = await originalFetch(`${baseUrl}/api/search`);
    assert.equal(badRes.status, 400);

    // Search with limit > 20 clamps to 20
    const res1 = await originalFetch(`${baseUrl}/api/search?q=hobbit&limit=50`);
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.cached, false);
    assert.equal(data1.docs.length, 1);
    assert.equal(data1.docs[0].cover_i, 6979861);
    assert.equal(data1.docs[0].isbn, '9780547928227');
    assert.match(seenRequests[0].url, /limit=20/);
    assert.match(seenRequests[0].options.headers['User-Agent'], /TheLibraryStuff/);

    // Second call uses cache
    const res2 = await originalFetch(`${baseUrl}/api/search?q=hobbit&limit=20`);
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.cached, true);
    assert.equal(seenRequests.length, 1);
  } finally {
    global.fetch = originalFetch;
    server.close();
  }
});

test('Proxy search returns 502 with friendly message on timeout or rate limit', async () => {
  proxyRouter._clearCache();
  const originalFetch = global.fetch;

  global.fetch = async (url, options = {}) => {
    if (String(url).startsWith('http://127.0.0.1')) {
      return originalFetch(url, options);
    }
    if (String(url).includes('slowbook')) {
      const abortErr = new Error('The operation was aborted');
      abortErr.name = 'AbortError';
      throw abortErr;
    }
    return {
      ok: false,
      status: 429,
      json: async () => ({}),
    };
  };

  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const timeoutRes = await originalFetch(`${baseUrl}/api/search?q=slowbook`);
    assert.equal(timeoutRes.status, 502);
    const timeoutData = await timeoutRes.json();
    assert.match(timeoutData.error, /taking too long/i);

    const rateRes = await originalFetch(`${baseUrl}/api/search?q=ratebook`);
    assert.equal(rateRes.status, 502);
    const rateData = await rateRes.json();
    assert.match(rateData.error, /rate-limiting/i);
  } finally {
    global.fetch = originalFetch;
    server.close();
  }
});

test('GET /api/book/:workId proxies work details, normalizes description, and caches', async () => {
  proxyRouter._clearCache();
  const originalFetch = global.fetch;
  let fetchCount = 0;

  global.fetch = async (url, options = {}) => {
    if (String(url).startsWith('http://127.0.0.1')) {
      return originalFetch(url, options);
    }
    fetchCount += 1;
    return {
      ok: true,
      status: 200,
      json: async () => ({
        key: '/works/OL82563W',
        title: 'The Hobbit',
        description: { type: '/type/text', value: 'In a hole in the ground there lived a hobbit.' },
        subjects: ['Fantasy', 'Dragons', 'Middle-earth'],
        covers: [6979861],
      }),
    };
  };

  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const res1 = await originalFetch(`${baseUrl}/api/book/OL82563W`);
    assert.equal(res1.status, 200);
    const data1 = await res1.json();
    assert.equal(data1.cached, false);
    assert.equal(data1.workId, 'OL82563W');
    assert.equal(data1.description, 'In a hole in the ground there lived a hobbit.');
    assert.deepEqual(data1.subjects, ['Fantasy', 'Dragons', 'Middle-earth']);

    const res2 = await originalFetch(`${baseUrl}/api/book/OL82563W`);
    assert.equal(res2.status, 200);
    const data2 = await res2.json();
    assert.equal(data2.cached, true);
    assert.equal(fetchCount, 1);
  } finally {
    global.fetch = originalFetch;
    server.close();
  }
});

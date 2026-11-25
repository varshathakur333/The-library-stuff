const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/index');

function startServer() {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
}

test('Health and readiness endpoints respond OK', async () => {
  const server = await startServer();
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const healthRes = await fetch(`${baseUrl}/healthz`);
    assert.equal(healthRes.status, 200);
    const healthData = await healthRes.json();
    assert.equal(healthData.status, 'ok');

    const readyRes = await fetch(`${baseUrl}/readyz`);
    assert.equal(readyRes.status, 200);
    const readyData = await readyRes.json();
    assert.equal(readyData.ready, true);
  } finally {
    server.close();
  }
});

test('Auth, shelf, and CPU-intensive notes workflow', async () => {
  const server = await startServer();
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Register a test user
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'test@librarystuff.local', password: 'password123', name: 'Tester' }),
    });
    assert.equal(regRes.status, 201);
    const regData = await regRes.json();
    assert.ok(regData.token);
    const token = regData.token;

    // 2. Add a book to shelf
    const shelfRes = await fetch(`${baseUrl}/api/shelf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bookId: 'OL12345W',
        title: 'Designing Data-Intensive Applications',
        author: 'Martin Kleppmann',
        status: 'reading',
        progressPages: 120,
        totalPages: 600,
      }),
    });
    assert.equal(shelfRes.status, 200);
    const shelfData = await shelfRes.json();
    assert.equal(shelfData.entry.title, 'Designing Data-Intensive Applications');

    // 3. Add note with CPU work (simulating HPA load)
    const noteRes = await fetch(`${baseUrl}/api/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        shelfEntryId: 'OL12345W',
        type: 'reflection',
        content: 'Reliability is about continuing to work correctly even when things go wrong.',
        pageNumber: 6,
        work: 1000, // Small iterations for fast unit test
      }),
    });
    assert.equal(noteRes.status, 201);
    const noteData = await noteRes.json();
    assert.ok(noteData.note.noteId);
    assert.ok(noteData._cpuLoadBench);

    // 4. Verify Prometheus /metrics endpoint is reporting
    const metricsRes = await fetch(`${baseUrl}/metrics`);
    assert.equal(metricsRes.status, 200);
    const metricsText = await metricsRes.text();
    assert.match(metricsText, /library_stuff_http_requests_total/);
  } finally {
    server.close();
  }
});

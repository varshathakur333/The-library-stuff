const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/index');
const storage = require('../src/storage');
const { DynamoStorage } = require('../src/storage/dynamoStorage');

function startServer() {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function registerTestUser(baseUrl, email) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'password123', name: 'Shelf Tester' }),
  });
  assert.equal(res.status, 201);
  return res.json();
}

test('Favourite toggle and rating update via POST/PATCH do not reset progress or timestamps', async () => {
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const { token } = await registerTestUser(baseUrl, 'merge-test@librarystuff.local');

    // Initial add on reading shelf with progress
    const addRes = await fetch(`${baseUrl}/api/shelf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bookId: '/works/OL99881W',
        title: 'Dune',
        author: 'Frank Herbert',
        status: 'reading',
        progressPages: 245,
        totalPages: 688,
        owned: true,
      }),
    });
    assert.equal(addRes.status, 200);
    const added = (await addRes.json()).entry;
    assert.equal(added.bookId, 'OL99881W');
    assert.equal(added.progressPages, 245);
    assert.equal(added.totalPages, 688);
    assert.equal(added.owned, true);
    assert.equal(added.favorite, false);
    assert.equal(added.rating, 0);
    assert.ok(added.startedAt);
    assert.ok(added.addedAt);

    // Toggle favorite via POST without progressPages/totalPages/status/owned
    const favRes = await fetch(`${baseUrl}/api/shelf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bookId: 'OL99881W',
        title: 'Dune',
        favorite: true,
      }),
    });
    assert.equal(favRes.status, 200);
    const faved = (await favRes.json()).entry;
    assert.equal(faved.favorite, true);
    assert.equal(faved.progressPages, 245);
    assert.equal(faved.totalPages, 688);
    assert.equal(faved.status, 'reading');
    assert.equal(faved.owned, true);
    assert.equal(faved.startedAt, added.startedAt);

    // Update rating via PATCH and confirm progress & flags stay intact
    const patchRes = await fetch(`${baseUrl}/api/shelf/OL99881W`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ rating: 5 }),
    });
    assert.equal(patchRes.status, 200);
    const patched = (await patchRes.json()).entry;
    assert.equal(patched.rating, 5);
    assert.equal(patched.progressPages, 245);
    assert.equal(patched.favorite, true);

    // Confirm rating persists on GET /api/shelf
    const listRes = await fetch(`${baseUrl}/api/shelf`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(listRes.status, 200);
    const { entries } = await listRes.json();
    assert.equal(entries.length, 1);
    assert.equal(entries[0].rating, 5);
    assert.equal(entries[0].progressPages, 245);
  } finally {
    server.close();
  }
});

test('An entry with no status can exist (wishlist only)', async () => {
  const server = await startServer();
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const { token } = await registerTestUser(baseUrl, 'wishlist-only@librarystuff.local');

    const res = await fetch(`${baseUrl}/api/shelf`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bookId: 'OL55511W',
        title: 'The Left Hand of Darkness',
        author: 'Ursula K. Le Guin',
        status: '',
        wishlist: true,
      }),
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.entry.status, '');
    assert.equal(data.entry.wishlist, true);
    assert.equal(data.entry.owned, false);
    assert.equal(data.entry.favorite, false);
    assert.equal(data.entry.rating, 0);
  } finally {
    server.close();
  }
});

test('Old-shaped shelf entries without new fields load cleanly in Memory and DynamoDB storage', async () => {
  const legacyItem = {
    shelfEntryId: 'OL_LEGACY',
    bookId: 'OL_LEGACY',
    title: 'Legacy Entry',
    author: 'Classic Author',
    coverUrl: '',
    status: 'read',
    progressPages: 200,
    totalPages: 200,
    startedAt: '2025-01-01T00:00:00.000Z',
    finishedAt: '2025-01-10T00:00:00.000Z',
    updatedAt: '2025-01-10T00:00:00.000Z',
  };

  // MemoryStorage legacy simulation
  storage.shelves.set('legacy_user', new Map([['OL_LEGACY', legacyItem]]));
  const memEntries = await storage.getShelfEntries('legacy_user');
  assert.equal(memEntries.length, 1);
  assert.equal(memEntries[0].owned, false);
  assert.equal(memEntries[0].wishlist, false);
  assert.equal(memEntries[0].favorite, false);
  assert.equal(memEntries[0].rating, 0);
  assert.equal(memEntries[0].addedAt, '2025-01-10T00:00:00.000Z');

  // DynamoStorage legacy simulation with stubbed DocumentClient
  const dynamo = new DynamoStorage({
    send: async () => ({ Items: [legacyItem] }),
  });
  const dynamoEntries = await dynamo.getShelfEntries('legacy_user');
  assert.equal(dynamoEntries.length, 1);
  assert.equal(dynamoEntries[0].owned, false);
  assert.equal(dynamoEntries[0].wishlist, false);
  assert.equal(dynamoEntries[0].favorite, false);
  assert.equal(dynamoEntries[0].rating, 0);
  assert.equal(dynamoEntries[0].addedAt, '2025-01-10T00:00:00.000Z');
});

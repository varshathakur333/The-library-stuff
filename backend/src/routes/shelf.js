const express = require('express');
const { authenticate } = require('./auth');
const storage = require('../storage');
const { VALID_STATUSES, cleanBookId, mergeShelfEntry } = require('../storage/shelfUtils');

const router = express.Router();

function isValidStatusInput(body) {
  if (!Object.prototype.hasOwnProperty.call(body, 'status') || body.status === undefined) {
    return true;
  }
  const normalized = body.status === null ? '' : String(body.status);
  return VALID_STATUSES.has(normalized);
}

// GET /api/shelf - List user's shelf entries
router.get('/', authenticate, async (req, res) => {
  try {
    const entries = await storage.getShelfEntries(req.user.userId);
    res.json({ entries });
  } catch (err) {
    console.error('Get shelf error:', err);
    res.status(500).json({ error: 'Failed to fetch shelf entries' });
  }
});

// POST /api/shelf - Add or merge a book on the user's shelf
router.post('/', authenticate, async (req, res) => {
  try {
    const { bookId, title } = req.body;
    const cleanedBookId = cleanBookId(bookId);
    if (!cleanedBookId || !title) {
      return res.status(400).json({ error: 'bookId and title are required' });
    }
    if (!isValidStatusInput(req.body)) {
      return res.status(400).json({ error: 'Invalid shelf status' });
    }

    const shelfEntryId = cleanedBookId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const existing = await storage.getShelfEntry(req.user.userId, shelfEntryId);
    const merged = mergeShelfEntry(
      existing,
      { ...req.body, bookId: cleanedBookId },
      new Date().toISOString()
    );

    const saved = await storage.upsertShelfEntry(req.user.userId, merged);
    res.status(200).json({ message: 'Shelf entry updated', entry: saved });
  } catch (err) {
    console.error('Upsert shelf error:', err);
    res.status(500).json({ error: 'Failed to update shelf entry' });
  }
});

// PATCH /api/shelf/:id - Partial update of an existing shelf entry
router.patch('/:id', authenticate, async (req, res) => {
  try {
    if (!isValidStatusInput(req.body)) {
      return res.status(400).json({ error: 'Invalid shelf status' });
    }

    const shelfEntryId = cleanBookId(req.params.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    const existing = await storage.getShelfEntry(req.user.userId, shelfEntryId);
    if (!existing) {
      return res.status(404).json({ error: 'Shelf entry not found' });
    }

    const merged = mergeShelfEntry(existing, req.body, new Date().toISOString());
    const saved = await storage.upsertShelfEntry(req.user.userId, merged);
    res.status(200).json({ message: 'Shelf entry updated', entry: saved });
  } catch (err) {
    console.error('Patch shelf error:', err);
    res.status(500).json({ error: 'Failed to update shelf entry' });
  }
});

// DELETE /api/shelf/:id - Remove book from shelf
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await storage.deleteShelfEntry(req.user.userId, req.params.id);
    res.json({ message: 'Shelf entry deleted', shelfEntryId: req.params.id });
  } catch (err) {
    console.error('Delete shelf error:', err);
    res.status(500).json({ error: 'Failed to delete shelf entry' });
  }
});

module.exports = router;

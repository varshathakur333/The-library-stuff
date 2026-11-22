const express = require('express');
const { authenticate } = require('./auth');
const storage = require('../storage');

const router = express.Router();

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

// POST /api/shelf - Add or update a book on the user's shelf
router.post('/', authenticate, async (req, res) => {
  try {
    const { bookId, title, author, coverUrl, status, progressPages, totalPages } = req.body;
    if (!bookId || !title) {
      return res.status(400).json({ error: 'bookId and title are required' });
    }

    const shelfEntryId = bookId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const existingEntries = await storage.getShelfEntries(req.user.userId);
    const existing = existingEntries.find((e) => e.shelfEntryId === shelfEntryId);

    const now = new Date().toISOString();
    const entry = {
      shelfEntryId,
      bookId,
      title,
      author: author || 'Unknown Author',
      coverUrl: coverUrl || '',
      status: status || 'want-to-read', // 'want-to-read' | 'reading' | 'read'
      progressPages: Number(progressPages) || 0,
      totalPages: Number(totalPages) || 0,
      startedAt: existing?.startedAt || (status === 'reading' ? now : null),
      finishedAt: status === 'read' ? now : null,
      updatedAt: now,
    };

    const saved = await storage.upsertShelfEntry(req.user.userId, entry);
    res.status(200).json({ message: 'Shelf entry updated', entry: saved });
  } catch (err) {
    console.error('Upsert shelf error:', err);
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

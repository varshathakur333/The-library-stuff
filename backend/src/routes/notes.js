const express = require('express');
const crypto = require('crypto');
const { authenticate } = require('./auth');
const storage = require('../storage');
const { cpuWorkIterationsTotal } = require('../metrics');

const router = express.Router();

/**
 * CPU-intensive calculation helper:
 * Simulates heavy text analysis, hashing, and summarization computation.
 * This directly triggers container CPU usage so the Horizontal Pod Autoscaler (HPA)
 * scales pods from 2 to 6 when synthetic load is injected.
 */
function performCpuWork(iterations = 15000) {
  const start = Date.now();
  let result = 'init';
  for (let i = 0; i < iterations; i++) {
    result = crypto.pbkdf2Sync(result + i, 'library-salt', 2, 32, 'sha256').toString('hex');
  }
  cpuWorkIterationsTotal.inc(iterations);
  return { durationMs: Date.now() - start, iterations };
}

// GET /api/notes - List notes (with optional filter by shelfEntryId & synthetic CPU load)
router.get('/', authenticate, async (req, res) => {
  try {
    // Check if client requested explicit CPU load or simulate analysis workload
    const workCycles = parseInt(req.query.work || (process.env.DEFAULT_NOTE_CPU_WORK || '2500'), 10);
    const cpuBench = performCpuWork(workCycles);

    const shelfEntryId = req.query.shelfEntryId || null;
    const notes = await storage.getNotes(req.user.userId, shelfEntryId);

    res.json({
      notes,
      _cpuLoadBench: cpuBench,
    });
  } catch (err) {
    console.error('Get notes error:', err);
    res.status(500).json({ error: 'Failed to retrieve notes' });
  }
});

// POST /api/notes - Create a new note/reflection (with CPU-intensive processing for HPA demo)
router.post('/', authenticate, async (req, res) => {
  try {
    const { shelfEntryId, type, content, pageNumber, work } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Note content is required' });
    }

    // Heavy CPU work: cryptographic digestion & sentiment/summary hashing
    const workCycles = parseInt(work || (process.env.NOTE_HASH_WORK || '18000'), 10);
    const cpuBench = performCpuWork(workCycles);

    const noteId = `note_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const note = {
      noteId,
      shelfEntryId: shelfEntryId || 'general',
      type: type || 'reflection', // 'quote' | 'reflection'
      content,
      pageNumber: Number(pageNumber) || 0,
      createdAt: new Date().toISOString(),
    };

    const saved = await storage.createNote(req.user.userId, note);
    res.status(201).json({
      message: 'Note created successfully',
      note: saved,
      _cpuLoadBench: cpuBench,
    });
  } catch (err) {
    console.error('Create note error:', err);
    res.status(500).json({ error: 'Failed to create note' });
  }
});

// DELETE /api/notes/:id - Delete note
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await storage.deleteNote(req.user.userId, req.params.id);
    res.json({ message: 'Note deleted', noteId: req.params.id });
  } catch (err) {
    console.error('Delete note error:', err);
    res.status(500).json({ error: 'Failed to delete note' });
  }
});

module.exports = router;

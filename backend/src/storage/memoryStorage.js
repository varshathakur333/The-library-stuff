const { normalizeShelfEntry } = require('./shelfUtils');

class MemoryStorage {
  constructor() {
    this.users = new Map(); // email -> user
    this.shelves = new Map(); // userId -> Map(shelfEntryId -> entry)
    this.notes = new Map(); // userId -> Map(noteId -> note)
  }

  // --- User operations ---
  async getUserByEmail(email) {
    return this.users.get(email) || null;
  }

  async createUser(user) {
    this.users.set(user.email, user);
    return user;
  }

  // --- Shelf operations ---
  async getShelfEntries(userId) {
    const userShelf = this.shelves.get(userId);
    return userShelf ? Array.from(userShelf.values()).map(normalizeShelfEntry) : [];
  }

  async getShelfEntry(userId, shelfEntryId) {
    const userShelf = this.shelves.get(userId);
    if (!userShelf) return null;
    const item = userShelf.get(shelfEntryId);
    return item ? normalizeShelfEntry(item) : null;
  }

  async upsertShelfEntry(userId, entry) {
    if (!this.shelves.has(userId)) {
      this.shelves.set(userId, new Map());
    }
    const normalized = normalizeShelfEntry(entry);
    const userShelf = this.shelves.get(userId);
    userShelf.set(normalized.shelfEntryId, normalized);
    return normalized;
  }

  async deleteShelfEntry(userId, shelfEntryId) {
    const userShelf = this.shelves.get(userId);
    if (!userShelf) return false;
    return userShelf.delete(shelfEntryId);
  }

  // --- Notes operations ---
  async getNotes(userId, shelfEntryId = null) {
    const userNotes = this.notes.get(userId);
    if (!userNotes) return [];
    const notesArray = Array.from(userNotes.values());
    if (shelfEntryId) {
      return notesArray.filter((n) => n.shelfEntryId === shelfEntryId);
    }
    return notesArray;
  }

  async createNote(userId, note) {
    if (!this.notes.has(userId)) {
      this.notes.set(userId, new Map());
    }
    const userNotes = this.notes.get(userId);
    userNotes.set(note.noteId, note);
    return note;
  }

  async deleteNote(userId, noteId) {
    const userNotes = this.notes.get(userId);
    if (!userNotes) return false;
    return userNotes.delete(noteId);
  }
}

module.exports = { MemoryStorage };

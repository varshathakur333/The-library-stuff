import React, { useState } from 'react';
import { BookOpen, Plus, Quote, RefreshCw, Trash2 } from 'lucide-react';
import './NotesPanel.css';

export default function NotesPanel({
  notes,
  loading,
  error,
  shelfEntryId,
  bookLookup = {},
  standalone = false,
  onRetry,
  onCreateNote,
  onDeleteNote,
  onOpenBook,
}) {
  const [type, setType] = useState('reflection');
  const [pageNumber, setPageNumber] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!content.trim()) {
      setFormError('Please enter a quote or reflection before saving.');
      return;
    }
    setSaving(true);
    try {
      await onCreateNote({
        shelfEntryId,
        type,
        content: content.trim(),
        pageNumber: pageNumber ? Number(pageNumber) : 0,
      });
      setContent('');
      setPageNumber('');
    } catch (err) {
      setFormError(err.message || 'Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className={standalone ? 'notes-section-standalone' : 'notes-section'}
      aria-label="Reading notes and citations"
    >
      <h3 className="notes-heading">
        <Quote size={17} color="var(--accent-gold-dark)" aria-hidden="true" />
        {standalone ? 'Recent Reading Notes' : `Notes & Quotes (${notes.length})`}
      </h3>

      {!standalone && (
        <form className="note-form" onSubmit={handleSubmit}>
          <div className="note-form-row">
            <label htmlFor="note-type-select" className="sr-only">Note type</label>
            <select
              id="note-type-select"
              className="form-input"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="reflection">Reflection</option>
              <option value="quote">Quote</option>
            </select>

            <label htmlFor="note-page-input" className="sr-only">Page number</label>
            <input
              id="note-page-input"
              type="number"
              min="0"
              className="form-input"
              style={{ width: '130px' }}
              placeholder="Page #"
              value={pageNumber}
              onChange={(e) => setPageNumber(e.target.value)}
            />
          </div>

          <label htmlFor="note-content-input" className="sr-only">Note text</label>
          <textarea
            id="note-content-input"
            className="note-textarea"
            placeholder="Write a reflection or favorite passage..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
          {formError && <span className="field-error">{formError}</span>}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn-primary" disabled={saving}>
              <Plus size={15} aria-hidden="true" />
              {saving ? 'Saving...' : 'Add Note Card'}
            </button>
          </div>
        </form>
      )}

      {loading && (
        <div className="notes-card-grid" aria-busy="true" aria-label="Loading notes">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="note-index-card">
              <div className="skeleton-box" style={{ height: '14px', width: '45%' }} />
              <div className="skeleton-box" style={{ height: '48px', width: '100%' }} />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="state-box error" role="alert">
          <p style={{ marginTop: 0, fontWeight: 600 }}>{error}</p>
          {onRetry && (
            <button type="button" className="btn-secondary" onClick={onRetry}>
              <RefreshCw size={14} aria-hidden="true" />
              Try Again
            </button>
          )}
        </div>
      )}

      {!loading && !error && notes.length === 0 && (
        <div className="state-box" style={{ padding: '1.5rem 1rem' }}>
          <BookOpen size={24} color="var(--accent-gold-dark)" aria-hidden="true" />
          <p style={{ margin: '0.4rem 0 0', fontSize: '0.9rem' }}>
            {standalone
              ? 'No reading notes yet. Open any book on your shelf to jot down quotes and page reflections.'
              : 'No notes on this book yet. Add your first index card above.'}
          </p>
        </div>
      )}

      {!loading && !error && notes.length > 0 && (
        <div className="notes-card-grid">
          {notes.map((note) => {
            const linkedBook = bookLookup[note.shelfEntryId];
            return (
              <article key={note.noteId} className="note-index-card">
                <div className="note-card-top">
                  <span className="note-type-badge">{note.type || 'reflection'}</span>
                  {Number(note.pageNumber) > 0 && (
                    <span className="note-page-badge">p. {note.pageNumber}</span>
                  )}
                </div>

                {standalone && linkedBook && onOpenBook && (
                  <button type="button" className="note-book-link" onClick={() => onOpenBook(linkedBook)}>
                    {linkedBook.title}
                  </button>
                )}

                <p className={`note-content ${note.type === 'quote' ? 'is-quote' : ''}`}>
                  {note.type === 'quote' ? `"${note.content}"` : note.content}
                </p>

                <div className="note-card-footer">
                  <span>{note.createdAt ? new Date(note.createdAt).toLocaleDateString() : ''}</span>
                  <button
                    type="button"
                    className="note-delete-btn"
                    aria-label="Delete note"
                    onClick={() => onDeleteNote(note.noteId)}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

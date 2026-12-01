import React, { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { createNote, deleteNote, fetchNotes, getBookDetails, stripWorkPrefix } from '../api';
import BookCover from './BookCover';
import BookModalControls from './BookModalControls';
import NotesPanel from './NotesPanel';
import './BookModal.css';

function getFocusableElements(container) {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
  );
}

export default function BookModal({
  book,
  shelfEntry,
  token,
  onClose,
  onOpenAuth,
  onAddToShelf,
  onUpdateShelf,
}) {
  const modalRef = useRef(null);
  const closeBtnRef = useRef(null);
  const previousFocusRef = useRef(null);

  const [details, setDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');

  const [notes, setNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');

  const activeBook = shelfEntry || book;
  const workId = stripWorkPrefix(activeBook?.bookId || activeBook?.key);
  const authorDisplay =
    activeBook?.author ||
    activeBook?.authorText ||
    (Array.isArray(activeBook?.authors) ? activeBook.authors.join(', ') : 'Unknown Author');

  useEffect(() => {
    if (!activeBook) return undefined;
    previousFocusRef.current = document.activeElement;
    document.body.style.overflow = 'hidden';
    setTimeout(() => closeBtnRef.current?.focus(), 0);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key === 'Tab') {
        const focusables = getFocusableElements(modalRef.current);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [activeBook, onClose]);

  useEffect(() => {
    if (!workId) return undefined;
    let cancelled = false;
    setDetailsLoading(true);
    setDetailsError('');
    setDetails(null);

    getBookDetails(workId)
      .then((data) => { if (!cancelled) setDetails(data); })
      .catch((err) => { if (!cancelled) setDetailsError(err.message || 'Extra details unavailable.'); })
      .finally(() => { if (!cancelled) setDetailsLoading(false); });

    return () => { cancelled = true; };
  }, [workId]);

  const loadBookNotes = useCallback(async () => {
    if (!token || !shelfEntry?.shelfEntryId) { setNotes([]); return; }
    setNotesLoading(true);
    setNotesError('');
    try {
      setNotes(await fetchNotes(token, shelfEntry.shelfEntryId));
    } catch (err) {
      setNotesError(err.message || 'Could not load reading notes.');
    } finally {
      setNotesLoading(false);
    }
  }, [token, shelfEntry?.shelfEntryId]);

  useEffect(() => { loadBookNotes(); }, [loadBookNotes]);

  if (!activeBook) return null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        ref={modalRef}
        className="book-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="book-modal-header">
          <h2 id="book-modal-title" className="auth-dialog-title">Book Details</h2>
          <button ref={closeBtnRef} type="button" className="auth-close-btn" aria-label="Close book details" onClick={onClose}>
            <X size={20} />
          </button>
        </div>

        <div className="book-modal-body">
          <div className="book-modal-hero">
            <div className="book-modal-cover">
              <BookCover book={activeBook} size="L" />
            </div>

            <div>
              <h3 className="book-modal-title">{activeBook.title}</h3>
              <p className="book-modal-meta">
                by <strong>{authorDisplay}</strong>
                {activeBook.year ? ` • First published ${activeBook.year}` : ''}
              </p>

              {detailsLoading && (
                <div aria-busy="true" aria-label="Loading book description">
                  <div className="skeleton-box" style={{ height: '14px', width: '92%', marginBottom: '8px' }} />
                  <div className="skeleton-box" style={{ height: '14px', width: '80%', marginBottom: '8px' }} />
                  <div className="skeleton-box" style={{ height: '14px', width: '64%' }} />
                </div>
              )}

              {!detailsLoading && detailsError && (
                <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                  Summary details from Open Library are temporarily unavailable.
                </p>
              )}

              {!detailsLoading && details && (
                <>
                  <p className="book-description">
                    {details.description || 'No description is available for this work on Open Library.'}
                  </p>
                  {details.subjects?.length > 0 && (
                    <div className="subject-pills" aria-label="Subjects">
                      {details.subjects.slice(0, 8).map((subject) => (
                        <span key={subject} className="subject-pill">{subject}</span>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <BookModalControls
            activeBook={activeBook}
            shelfEntry={shelfEntry}
            token={token}
            onOpenAuth={onOpenAuth}
            onAddToShelf={onAddToShelf}
            onUpdateShelf={onUpdateShelf}
          />

          {token && shelfEntry && (
            <NotesPanel
              notes={notes}
              loading={notesLoading}
              error={notesError}
              shelfEntryId={shelfEntry.shelfEntryId}
              onRetry={loadBookNotes}
              onCreateNote={async (payload) => {
                const created = await createNote(token, payload);
                setNotes((curr) => [created, ...curr]);
              }}
              onDeleteNote={async (noteId) => {
                await deleteNote(token, noteId);
                setNotes((curr) => curr.filter((n) => n.noteId !== noteId));
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Bookmark, Check, Heart, Star } from 'lucide-react';

export default function BookModalControls({
  activeBook,
  shelfEntry,
  token,
  onOpenAuth,
  onAddToShelf,
  onUpdateShelf,
}) {
  const [pagesRead, setPagesRead] = useState(0);
  const [totalPages, setTotalPages] = useState(250);
  const [progressSaved, setProgressSaved] = useState(false);

  useEffect(() => {
    if (shelfEntry) {
      setPagesRead(Number(shelfEntry.progressPages) || 0);
      setTotalPages(Number(shelfEntry.totalPages) || 250);
    }
  }, [shelfEntry]);

  if (!token) {
    return (
      <div className="shelf-controls-card">
        <div className="controls-row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Sign in to rate this book, track reading progress, and save page notes.
          </span>
          <button type="button" className="btn-primary" onClick={onOpenAuth}>
            Sign In / Join Library
          </button>
        </div>
      </div>
    );
  }

  if (!shelfEntry) {
    return (
      <div className="shelf-controls-card">
        <div className="controls-row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Add this book to your shelf to rate, track progress, and write notes:
          </span>
          <select
            aria-label="Add book to shelf"
            className="shelf-select"
            style={{ width: 'auto' }}
            defaultValue=""
            onChange={(e) => { if (e.target.value) onAddToShelf(activeBook, e.target.value); }}
          >
            <option value="" disabled>+ Add to shelf...</option>
            <option value="read">I&apos;ve read</option>
            <option value="reading">I&apos;m reading</option>
            <option value="want-to-read">I plan to read</option>
            <option value="owned">I own</option>
            <option value="wishlist">Wish list</option>
            <option value="favorite">Favorites</option>
          </select>
        </div>
      </div>
    );
  }

  const pct = totalPages > 0 ? Math.min(100, Math.round((pagesRead / totalPages) * 100)) : 0;

  const handleSaveProgress = async (e) => {
    e.preventDefault();
    await onUpdateShelf(shelfEntry, {
      progressPages: Math.max(0, Number(pagesRead) || 0),
      totalPages: Math.max(1, Number(totalPages) || 1),
    });
    setProgressSaved(true);
    setTimeout(() => setProgressSaved(false), 1800);
  };

  return (
    <div className="shelf-controls-card">
      <div className="controls-row">
        <label htmlFor="modal-shelf-select" className="form-label">Shelf:</label>
        <select
          id="modal-shelf-select"
          className="form-input"
          value={shelfEntry.status || ''}
          onChange={(e) => onUpdateShelf(shelfEntry, { status: e.target.value })}
        >
          <option value="">No reading shelf</option>
          <option value="read">I&apos;ve read</option>
          <option value="reading">I&apos;m reading</option>
          <option value="want-to-read">I plan to read</option>
        </select>

        <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }} role="group" aria-label="Book rating">
          {[1, 2, 3, 4, 5].map((starVal) => {
            const filled = starVal <= (shelfEntry.rating || 0);
            return (
              <button
                key={starVal}
                type="button"
                className="star-btn"
                aria-label={`Rate ${starVal} stars`}
                aria-pressed={filled}
                onClick={() => onUpdateShelf(shelfEntry, { rating: starVal === shelfEntry.rating ? 0 : starVal })}
              >
                <Star
                  size={17}
                  color={filled ? 'var(--accent-star)' : 'var(--accent-star-empty)'}
                  fill={filled ? 'var(--accent-star)' : 'none'}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <button type="button" className={`popup-chip-btn ${shelfEntry.favorite ? 'active' : ''}`} aria-pressed={Boolean(shelfEntry.favorite)} onClick={() => onUpdateShelf(shelfEntry, { favorite: !shelfEntry.favorite })}>
          <Heart size={13} fill={shelfEntry.favorite ? '#c53030' : 'none'} color={shelfEntry.favorite ? '#c53030' : 'currentColor'} aria-hidden="true" />
          Favorite
        </button>
        <button type="button" className={`popup-chip-btn ${shelfEntry.owned ? 'active' : ''}`} aria-pressed={Boolean(shelfEntry.owned)} onClick={() => onUpdateShelf(shelfEntry, { owned: !shelfEntry.owned })}>
          <Check size={13} aria-hidden="true" />
          I own
        </button>
        <button type="button" className={`popup-chip-btn ${shelfEntry.wishlist ? 'active' : ''}`} aria-pressed={Boolean(shelfEntry.wishlist)} onClick={() => onUpdateShelf(shelfEntry, { wishlist: !shelfEntry.wishlist })}>
          <Bookmark size={13} aria-hidden="true" />
          Wish list
        </button>
      </div>

      <form onSubmit={handleSaveProgress}>
        <div className="progress-bar-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Reading progress">
          <div className="progress-bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <div className="progress-inputs" style={{ marginTop: '0.6rem' }}>
          <label htmlFor="modal-pages-read">Pages read:</label>
          <input id="modal-pages-read" type="number" min="0" className="form-input" style={{ width: '88px', padding: '0.3rem 0.5rem' }} value={pagesRead} onChange={(e) => setPagesRead(e.target.value)} />
          <span>of</span>
          <label htmlFor="modal-total-pages" className="sr-only">Total pages</label>
          <input id="modal-total-pages" type="number" min="1" className="form-input" style={{ width: '88px', padding: '0.3rem 0.5rem' }} value={totalPages} onChange={(e) => setTotalPages(e.target.value)} />
          <span>pages ({pct}%)</span>
          <button type="submit" className="btn-secondary">
            {progressSaved ? 'Saved!' : 'Save Progress'}
          </button>
        </div>
      </form>
    </div>
  );
}

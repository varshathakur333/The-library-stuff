import React, { useEffect, useState } from 'react';
import { Flame, Plus, RefreshCw } from 'lucide-react';
import BookCover from './BookCover';
import './Shelf.css';

function computeColumns(width) {
  if (width >= 1080) return 6;
  if (width >= 820) return 4;
  if (width >= 520) return 3;
  return 2;
}

export default function TrendingShelf({
  books,
  loading,
  error,
  onRetry,
  onSelectBook,
  onAddBook,
}) {
  const [cols, setCols] = useState(() =>
    typeof window === 'undefined' ? 6 : computeColumns(window.innerWidth)
  );

  useEffect(() => {
    const onResize = () => setCols(computeColumns(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const rows = [];
  for (let i = 0; i < books.length; i += cols) {
    rows.push(books.slice(i, i + cols));
  }

  return (
    <section className="wooden-shelf-panel" aria-label="Popular right now bookshelf">
      <div className="shelf-panel-header">
        <div>
          <h2 className="shelf-panel-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Flame size={20} color="#e2b548" aria-hidden="true" />
            Popular right now
          </h2>
          <p className="shelf-panel-subtitle">
            Trending books across Open Library — click any cover for details or add to your shelves
          </p>
        </div>
      </div>

      {loading && (
        <div className="shelf-row-unit" aria-busy="true" aria-label="Loading popular books">
          <div className="shelf-books-row" style={{ '--shelf-cols': cols }}>
            {Array.from({ length: cols }).map((_, idx) => (
              <div key={idx} className="skeleton-box" style={{ width: '100%', aspectRatio: '2 / 3' }} />
            ))}
          </div>
          <div className="wood-plank" aria-hidden="true" />
        </div>
      )}

      {!loading && error && (
        <div className="empty-shelf-row">
          <div className="empty-shelf-content">
            <p className="empty-shelf-text">{error}</p>
            <button type="button" className="btn-primary" onClick={onRetry}>
              <RefreshCw size={15} aria-hidden="true" />
              Try Again
            </button>
          </div>
          <div className="wood-plank" aria-hidden="true" />
        </div>
      )}

      {!loading && !error && books.length === 0 && (
        <div className="empty-shelf-row">
          <div className="empty-shelf-content">
            <p className="empty-shelf-text">No popular books are listed right now.</p>
          </div>
          <div className="wood-plank" aria-hidden="true" />
        </div>
      )}

      {!loading && !error && books.length > 0 && (
        <div className="shelf-rows-stack">
          {rows.map((rowBooks, rowIdx) => (
            <div key={rowIdx} className="shelf-row-unit">
              <div className="shelf-books-row" style={{ '--shelf-cols': cols }}>
                {rowBooks.map((book) => (
                  <article key={book.key || book.bookId} className="trending-book-tile">
                    <button
                      type="button"
                      className="trending-cover-btn"
                      onClick={() => onSelectBook(book)}
                      aria-label={`Open details for ${book.title}`}
                    >
                      <BookCover book={book} size="M" />
                    </button>
                    <button
                      type="button"
                      className="trending-add-btn"
                      onClick={() => onAddBook(book, 'want-to-read')}
                    >
                      <Plus size={12} aria-hidden="true" />
                      Add
                    </button>
                  </article>
                ))}
              </div>
              <div className="wood-plank" aria-hidden="true" />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

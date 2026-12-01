import React from 'react';
import { ArrowLeft, BookOpen, RefreshCw } from 'lucide-react';
import BookCover from './BookCover';
import './search.css';

const SHELF_OPTIONS = [
  { value: 'read', label: "I've read" },
  { value: 'reading', label: "I'm reading" },
  { value: 'want-to-read', label: 'I plan to read' },
  { value: 'owned', label: 'I own' },
  { value: 'wishlist', label: 'Wish list' },
  { value: 'favorite', label: 'Favorites' },
];

export default function SearchResults({
  query,
  results,
  loading,
  error,
  onRetry,
  onAddToShelf,
  onSelectBook,
  onBackToShelf,
}) {
  return (
    <section className="results-panel" aria-label="Book search results">
      <div className="results-header">
        <div>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.35rem' }}>
            {query ? `Search results for "${query}"` : 'Search the Catalog'}
          </h1>
          {!loading && !error && query && (
            <p style={{ margin: '0.2rem 0 0', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Showing {results.length} {results.length === 1 ? 'edition' : 'editions'} from Open Library
            </p>
          )}
        </div>

        <button type="button" className="btn-secondary" onClick={onBackToShelf}>
          <ArrowLeft size={15} aria-hidden="true" />
          Back to Bookshelf
        </button>
      </div>

      {loading && (
        <div className="results-grid" aria-busy="true" aria-label="Loading search results">
          {Array.from({ length: 10 }).map((_, idx) => (
            <div key={idx} className="result-card">
              <div className="skeleton-box" style={{ width: '100%', aspectRatio: '2 / 3' }} />
              <div className="skeleton-box" style={{ height: '16px', width: '85%' }} />
              <div className="skeleton-box" style={{ height: '12px', width: '60%' }} />
              <div className="skeleton-box" style={{ height: '32px', width: '100%', marginTop: 'auto' }} />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="state-box error" role="alert">
          <p style={{ marginTop: 0, fontWeight: 600 }}>{error}</p>
          <button type="button" className="btn-secondary" onClick={onRetry}>
            <RefreshCw size={15} aria-hidden="true" />
            Try Again
          </button>
        </div>
      )}

      {!loading && !error && !query && (
        <div className="state-box">
          <BookOpen size={36} color="#946c15" aria-hidden="true" />
          <p>Type a title, author, or ISBN in the search box above and press Enter.</p>
        </div>
      )}

      {!loading && !error && query && results.length === 0 && (
        <div className="state-box">
          <BookOpen size={36} color="#946c15" aria-hidden="true" />
          <p style={{ fontWeight: 600 }}>No books matched &quot;{query}&quot;.</p>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Try checking the spelling or searching by author surname or ISBN.
          </p>
        </div>
      )}

      {!loading && !error && results.length > 0 && (
        <div className="results-grid">
          {results.map((book) => (
            <article key={book.key || book.bookId} className="result-card">
              <button
                type="button"
                className="result-cover-btn"
                onClick={() => onSelectBook(book)}
                aria-label={`View details for ${book.title}`}
              >
                <BookCover book={book} size="M" />
              </button>
              <h2 className="result-title" title={book.title}>
                <button type="button" className="result-title-btn" onClick={() => onSelectBook(book)}>
                  {book.title}
                </button>
              </h2>
              <p className="result-meta">
                {book.authorText}
                {book.year ? ` (${book.year})` : ''}
              </p>

              <div className="result-actions">
                <label htmlFor={`add-shelf-${book.bookId}`} className="sr-only">
                  Add {book.title} to shelf
                </label>
                <select
                  id={`add-shelf-${book.bookId}`}
                  className="shelf-select"
                  defaultValue=""
                  onChange={(e) => {
                    const value = e.target.value;
                    if (!value) return;
                    onAddToShelf(book, value);
                    e.target.value = '';
                  }}
                >
                  <option value="" disabled>
                    + Add to shelf...
                  </option>
                  {SHELF_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

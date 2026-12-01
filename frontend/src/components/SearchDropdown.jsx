import React from 'react';
import BookCover from './BookCover';

export default function SearchDropdown({
  isOpen,
  query,
  results,
  loading,
  error,
  onSelectBook,
  onViewAll,
}) {
  if (!isOpen || !query.trim()) return null;

  return (
    <div className="search-dropdown" role="listbox" aria-label="Book search suggestions">
      {loading && (
        <div className="dropdown-state">Searching Open Library for "{query.trim()}"...</div>
      )}

      {!loading && error && (
        <div className="dropdown-state" role="alert">
          {error}
        </div>
      )}

      {!loading && !error && results.length === 0 && (
        <div className="dropdown-state">No matches found for "{query.trim()}".</div>
      )}

      {!loading && !error && results.length > 0 && (
        <>
          {results.slice(0, 8).map((book) => (
            <button
              key={book.key || book.bookId}
              type="button"
              className="dropdown-item"
              role="option"
              onClick={() => onSelectBook(book)}
            >
              <div className="dropdown-thumb">
                <BookCover book={book} size="M" compact />
              </div>
              <div className="dropdown-meta">
                <div className="dropdown-title">{book.title}</div>
                <div className="dropdown-author">
                  {book.authorText}
                  {book.year ? ` • ${book.year}` : ''}
                </div>
              </div>
            </button>
          ))}
          <button type="button" className="dropdown-footer" onClick={onViewAll}>
            See all results for "{query.trim()}" (Press Enter)
          </button>
        </>
      )}
    </div>
  );
}

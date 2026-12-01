import React, { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import BookCard from './BookCard';
import EmptyShelf from './EmptyShelf';
import './Shelf.css';

function computeColumns(width) {
  if (width >= 1080) return 7;
  if (width >= 820) return 5;
  if (width >= 520) return 3;
  return 2;
}

function useBooksPerRow() {
  const [cols, setCols] = useState(() =>
    typeof window === 'undefined' ? 7 : computeColumns(window.innerWidth)
  );

  useEffect(() => {
    const onResize = () => setCols(computeColumns(window.innerWidth));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return cols;
}

function chunkBooks(books, size) {
  const rows = [];
  for (let i = 0; i < books.length; i += size) {
    rows.push(books.slice(i, i + size));
  }
  return rows;
}

export default function Shelf({
  shelfLabel,
  books,
  loading,
  onSelectBook,
  onMoveShelf,
  onRate,
  onToggleFlag,
  onRemove,
  onBrowseCatalog,
}) {
  const cols = useBooksPerRow();
  const rows = chunkBooks(books, cols);

  return (
    <section className="wooden-shelf-panel" aria-label={`${shelfLabel} bookshelf`}>
      <div className="shelf-panel-header">
        <div>
          <h1 className="shelf-panel-title">{shelfLabel}</h1>
          <p className="shelf-panel-subtitle">
            {books.length} {books.length === 1 ? 'book' : 'books'} on this shelf
          </p>
        </div>

        <button type="button" className="btn-primary" onClick={onBrowseCatalog}>
          <Search size={15} aria-hidden="true" />
          Add Books
        </button>
      </div>

      {loading ? (
        <div className="shelf-row-unit" aria-busy="true" aria-label="Loading shelf">
          <div className="shelf-books-row" style={{ '--shelf-cols': cols }}>
            {Array.from({ length: Math.min(cols, 5) }).map((_, idx) => (
              <div key={idx} className="skeleton-box" style={{ width: '100%', aspectRatio: '2 / 3' }} />
            ))}
          </div>
          <div className="wood-plank" aria-hidden="true" />
        </div>
      ) : books.length === 0 ? (
        <EmptyShelf shelfLabel={shelfLabel} onBrowseCatalog={onBrowseCatalog} />
      ) : (
        <div className="shelf-rows-stack">
          {rows.map((rowBooks, rowIndex) => (
            <div key={rowIndex} className="shelf-row-unit">
              <div className="shelf-books-row" style={{ '--shelf-cols': cols }}>
                {rowBooks.map((book) => (
                  <BookCard
                    key={book.shelfEntryId || book.bookId}
                    book={book}
                    onSelect={onSelectBook}
                    onMoveShelf={onMoveShelf}
                    onRate={onRate}
                    onToggleFlag={onToggleFlag}
                    onRemove={onRemove}
                  />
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

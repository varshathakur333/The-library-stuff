import React from 'react';
import { Bookmark, Check, Heart, Star, Trash2 } from 'lucide-react';
import BookCover from './BookCover';
import './BookCard.css';

function isRecentlyAdded(addedAt) {
  if (!addedAt) return false;
  const ageMs = Date.now() - new Date(addedAt).getTime();
  return Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= 7 * 24 * 60 * 60 * 1000;
}

export default function BookCard({
  book,
  onSelect,
  onMoveShelf,
  onRate,
  onToggleFlag,
  onRemove,
}) {
  const rating = Number(book.rating) || 0;
  const isNew = isRecentlyAdded(book.addedAt);

  return (
    <article className="book-card">
      <button
        type="button"
        className="book-cover-trigger"
        onClick={() => onSelect(book)}
        aria-label={`Open details for ${book.title}`}
      >
        <BookCover book={book} size="M" />
        {isNew && <span className="book-new-ribbon">NEW</span>}
        {book.favorite && (
          <span className="book-fav-badge" aria-label="Favorite book">
            <Heart size={13} color="#c53030" fill="#c53030" aria-hidden="true" />
          </span>
        )}
      </button>

      <div className="book-stars-row" role="group" aria-label={`Rating for ${book.title}`}>
        {[1, 2, 3, 4, 5].map((starValue) => {
          const filled = starValue <= rating;
          return (
            <button
              key={starValue}
              type="button"
              className="star-btn"
              aria-label={`Rate ${starValue} out of 5 stars`}
              aria-pressed={filled}
              onClick={() => onRate(book, starValue === rating ? 0 : starValue)}
            >
              <Star
                size={13}
                color={filled ? 'var(--accent-star)' : 'var(--accent-star-empty)'}
                fill={filled ? 'var(--accent-star)' : 'none'}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      <div className="book-hover-popup" role="region" aria-label={`Quick actions for ${book.title}`}>
        <p className="popup-title">{book.title}</p>
        <p className="popup-author">{book.author || 'Unknown Author'}</p>

        <label htmlFor={`move-shelf-${book.shelfEntryId}`} className="sr-only">
          Reading shelf for {book.title}
        </label>
        <select
          id={`move-shelf-${book.shelfEntryId}`}
          className="popup-select"
          value={book.status || ''}
          onChange={(e) => onMoveShelf(book, e.target.value)}
        >
          <option value="">No reading shelf</option>
          <option value="read">I&apos;ve read</option>
          <option value="reading">I&apos;m reading</option>
          <option value="want-to-read">I plan to read</option>
        </select>

        <div className="popup-toggle-row">
          <button
            type="button"
            className={`popup-chip-btn ${book.favorite ? 'active' : ''}`}
            aria-pressed={Boolean(book.favorite)}
            onClick={() => onToggleFlag(book, 'favorite')}
          >
            <Heart size={12} fill={book.favorite ? '#c53030' : 'none'} color={book.favorite ? '#c53030' : 'currentColor'} aria-hidden="true" />
            Fav
          </button>
          <button
            type="button"
            className={`popup-chip-btn ${book.owned ? 'active' : ''}`}
            aria-pressed={Boolean(book.owned)}
            onClick={() => onToggleFlag(book, 'owned')}
          >
            <Check size={12} aria-hidden="true" />
            Own
          </button>
          <button
            type="button"
            className={`popup-chip-btn ${book.wishlist ? 'active' : ''}`}
            aria-pressed={Boolean(book.wishlist)}
            onClick={() => onToggleFlag(book, 'wishlist')}
          >
            <Bookmark size={12} aria-hidden="true" />
            Wish
          </button>
        </div>

        <button type="button" className="popup-remove-btn" onClick={() => onRemove(book)}>
          <Trash2 size={12} aria-hidden="true" />
          Remove from shelf
        </button>
      </div>
    </article>
  );
}

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bookmark, Check, Heart, Star, Trash2 } from 'lucide-react';
import BookCover from './BookCover';
import './BookCard.css';

const POPUP_GAP = 8;
const VIEWPORT_MARGIN = 8;
const CLOSE_DELAY_MS = 150;

function isRecentlyAdded(addedAt) {
  if (!addedAt) return false;
  const ageMs = Date.now() - new Date(addedAt).getTime();
  return Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= 7 * 24 * 60 * 60 * 1000;
}

function computePopupCoords(coverRect, popupRect) {
  const headerEl = document.querySelector('.site-header');
  const headerRect = headerEl ? headerEl.getBoundingClientRect() : null;
  const headerBottom = headerRect && headerRect.bottom > 0 ? headerRect.bottom : 0;
  const popupW = popupRect.width || 220;
  const popupH = popupRect.height || 200;
  const spaceAbove = coverRect.top - headerBottom - POPUP_GAP - VIEWPORT_MARGIN;
  const spaceBelow = window.innerHeight - coverRect.bottom - POPUP_GAP - VIEWPORT_MARGIN;

  let top;
  let maxHeight;
  if (spaceAbove >= popupH) {
    top = coverRect.top - popupH - POPUP_GAP;
  } else if (spaceBelow >= popupH) {
    top = coverRect.bottom + POPUP_GAP;
  } else if (spaceAbove >= spaceBelow) {
    maxHeight = Math.max(120, spaceAbove);
    top = headerBottom + VIEWPORT_MARGIN;
  } else {
    maxHeight = Math.max(120, spaceBelow);
    top = coverRect.bottom + POPUP_GAP;
  }

  const idealLeft = coverRect.left + coverRect.width / 2 - popupW / 2;
  const maxLeft = Math.max(VIEWPORT_MARGIN, window.innerWidth - popupW - VIEWPORT_MARGIN);
  const left = Math.min(Math.max(idealLeft, VIEWPORT_MARGIN), maxLeft);
  return { top: Math.round(top), left: Math.round(left), maxHeight };
}

export default function BookCard({ book, onSelect, onMoveShelf, onRate, onToggleFlag, onRemove }) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState({ top: -9999, left: -9999, maxHeight: undefined });
  const cardRef = useRef(null);
  const triggerRef = useRef(null);
  const popupRef = useRef(null);
  const closeTimerRef = useRef(null);
  const suppressNextClickRef = useRef(false);

  const rating = Number(book.rating) || 0;
  const isNew = isRecentlyAdded(book.addedAt);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => setIsOpen(false), CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current || !popupRef.current) return;
    setCoords(computePopupCoords(
      triggerRef.current.getBoundingClientRect(),
      popupRef.current.getBoundingClientRect()
    ));
  }, []);

  useLayoutEffect(() => {
    if (isOpen) updatePosition();
  }, [isOpen, book, updatePosition]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        if (popupRef.current?.contains(document.activeElement)) triggerRef.current?.focus();
      }
    };
    const handleViewport = (e) => {
      if (e.type === 'scroll' && popupRef.current?.contains(e.target)) return;
      setIsOpen(false);
    };
    const handleOutside = (e) => {
      if (cardRef.current?.contains(e.target) || popupRef.current?.contains(e.target)) return;
      setIsOpen(false);
    };
    window.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', handleViewport);
    window.addEventListener('scroll', handleViewport, true);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    document.addEventListener('pointerdown', handleOutside);
    return () => {
      window.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', handleViewport);
      window.removeEventListener('scroll', handleViewport, true);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('pointerdown', handleOutside);
    };
  }, [isOpen]);

  const handleBlurCapture = (e) => {
    const next = e.relatedTarget;
    if (next && (cardRef.current?.contains(next) || popupRef.current?.contains(next))) {
      clearCloseTimer();
      return;
    }
    scheduleClose();
  };

  const popup = isOpen
    ? createPortal(
        <div
          ref={popupRef}
          className="book-hover-popup"
          role="dialog"
          aria-label={`Quick actions for ${book.title}`}
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            maxHeight: coords.maxHeight ? `${coords.maxHeight}px` : undefined,
          }}
          onMouseEnter={clearCloseTimer}
          onMouseLeave={scheduleClose}
          onFocusCapture={clearCloseTimer}
          onBlurCapture={handleBlurCapture}
        >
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
        </div>,
        document.body
      )
    : null;

  return (
    <article
      ref={cardRef}
      className="book-card"
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') { clearCloseTimer(); setIsOpen(true); }
      }}
      onPointerLeave={(e) => { if (e.pointerType !== 'touch') scheduleClose(); }}
      onFocusCapture={() => { clearCloseTimer(); setIsOpen(true); }}
      onBlurCapture={handleBlurCapture}
    >
      <button
        ref={triggerRef}
        type="button"
        className="book-cover-trigger"
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' && !isOpen) {
            clearCloseTimer();
            suppressNextClickRef.current = true;
            setIsOpen(true);
          }
        }}
        onClick={() => {
          if (suppressNextClickRef.current) { suppressNextClickRef.current = false; return; }
          onSelect(book);
        }}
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
      {popup}
    </article>
  );
}

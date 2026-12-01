import React, { useEffect, useState } from 'react';
import { getCoverUrl } from '../api';
import './BookCover.css';

const SPINE_PALETTE = [
  '#5c2818',
  '#1e3a5f',
  '#234d32',
  '#5b3a29',
  '#4a2545',
  '#6b4423',
];

function pickSpineColor(title = '') {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return SPINE_PALETTE[hash % SPINE_PALETTE.length];
}

export default function BookCover({ book, size = 'M', compact = false, className = '' }) {
  const coverUrl = getCoverUrl(book, size);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [coverUrl]);

  const title = book?.title || 'Untitled';
  const authorText =
    book?.authorText ||
    (Array.isArray(book?.authors) ? book.authors.join(', ') : book?.author) ||
    'Unknown Author';

  const altText = `Cover of ${title} by ${authorText}`;
  const spineColor = pickSpineColor(title);

  return (
    <div className={`book-cover-frame ${className}`.trim()}>
      {coverUrl && !hasError ? (
        <img
          src={coverUrl}
          alt={altText}
          loading="lazy"
          className="book-cover-img"
          onError={() => setHasError(true)}
        />
      ) : (
        <div
          className={`book-cover-fallback ${compact ? 'compact' : ''}`}
          style={{ '--spine-color': spineColor }}
          role="img"
          aria-label={altText}
        >
          <span className="fallback-title">{title}</span>
          <span className="fallback-author">{authorText}</span>
        </div>
      )}
    </div>
  );
}

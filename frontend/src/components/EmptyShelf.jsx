import React from 'react';
import { BookOpen } from 'lucide-react';

export default function EmptyShelf({ shelfLabel, onBrowseCatalog }) {
  return (
    <div className="empty-shelf-row">
      <div className="empty-shelf-content">
        <BookOpen size={26} color="#fef6d8" aria-hidden="true" />
        <div>
          <p className="empty-shelf-text">
            No books on <strong>{shelfLabel}</strong> yet.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={onBrowseCatalog}>
          Browse the catalog
        </button>
      </div>
      <div className="wood-plank" aria-hidden="true" />
    </div>
  );
}

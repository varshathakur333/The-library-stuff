import React from 'react';
import { Quote, Share2 } from 'lucide-react';
import './Sidebar.css';

export const SHELF_DEFINITIONS = [
  { id: 'all', label: 'All books' },
  { id: 'read', label: "I've read" },
  { id: 'reading', label: "I'm reading" },
  { id: 'want-to-read', label: 'I plan to read' },
  { id: 'owned', label: 'I own' },
  { id: 'wishlist', label: 'Wish list' },
  { id: 'favorite', label: 'Favorites' },
];

export function computeShelfCounts(entries) {
  return {
    all: entries.length,
    read: entries.filter((b) => b.status === 'read').length,
    reading: entries.filter((b) => b.status === 'reading').length,
    'want-to-read': entries.filter((b) => b.status === 'want-to-read').length,
    owned: entries.filter((b) => Boolean(b.owned)).length,
    wishlist: entries.filter((b) => Boolean(b.wishlist)).length,
    favorite: entries.filter((b) => Boolean(b.favorite)).length,
  };
}

export function filterBooksForShelf(entries, shelfId) {
  switch (shelfId) {
    case 'read':
    case 'reading':
    case 'want-to-read':
      return entries.filter((b) => b.status === shelfId);
    case 'owned':
      return entries.filter((b) => Boolean(b.owned));
    case 'wishlist':
      return entries.filter((b) => Boolean(b.wishlist));
    case 'favorite':
      return entries.filter((b) => Boolean(b.favorite));
    case 'all':
    default:
      return entries;
  }
}

export default function Sidebar({
  activeView,
  activeShelf,
  counts,
  onSelectShelf,
  onSelectNotes,
  onShareClick,
}) {
  return (
    <aside className="shelf-sidebar" aria-label="Bookshelves navigation">
      <h2 className="sidebar-heading">My Shelves</h2>
      <ul className="shelf-nav-list">
        {SHELF_DEFINITIONS.map((shelf) => {
          const isActive = activeView === 'shelf' && activeShelf === shelf.id;
          return (
            <li key={shelf.id}>
              <button
                type="button"
                className={`shelf-nav-btn ${isActive ? 'active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectShelf(shelf.id)}
              >
                <span>{shelf.label}</span>
                <span className="shelf-nav-count">({counts[shelf.id] ?? 0})</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="sidebar-divider" aria-hidden="true" />

      <div className="sidebar-extra-actions">
        <button
          type="button"
          className={`btn-secondary sidebar-action-btn ${activeView === 'notes' ? 'active' : ''}`}
          onClick={onSelectNotes}
        >
          <Quote size={15} aria-hidden="true" />
          Reading Notes
        </button>

        <button
          type="button"
          className="btn-secondary sidebar-action-btn"
          style={{ marginTop: '0.45rem' }}
          onClick={onShareClick}
        >
          <Share2 size={15} aria-hidden="true" />
          Share my shelf
        </button>
      </div>
    </aside>
  );
}

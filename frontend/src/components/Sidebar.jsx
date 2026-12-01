import React from 'react';
import { Share2 } from 'lucide-react';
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

export default function Sidebar({ activeShelf, counts, onSelectShelf, onShareClick }) {
  return (
    <aside className="shelf-sidebar" aria-label="Bookshelves">
      <h2 className="sidebar-heading">My Shelves</h2>
      <ul className="shelf-nav-list">
        {SHELF_DEFINITIONS.map((shelf) => {
          const isActive = activeShelf === shelf.id;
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

      <button type="button" className="btn-secondary share-shelf-btn" onClick={onShareClick}>
        <Share2 size={15} aria-hidden="true" />
        Share my shelf
      </button>
    </aside>
  );
}

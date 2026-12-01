import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Library, Search, UserCheck, X } from 'lucide-react';
import { searchBooks } from '../api';
import SearchDropdown from './SearchDropdown';
import './search.css';

export default function Header({
  user,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onSelectDropdownBook,
  onOpenAuth,
  onSignOut,
  onGoHome,
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownResults, setDropdownResults] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);
  const [dropdownError, setDropdownError] = useState('');
  const wrapperRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setDropdownResults([]);
      setDropdownError('');
      setDropdownLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setDropdownLoading(true);
      setDropdownError('');
      try {
        const data = await searchBooks(trimmed, 8, { signal: controller.signal });
        setDropdownResults(data.books);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setDropdownError(err.message || 'Search failed. Please try again.');
          setDropdownResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setDropdownLoading(false);
        }
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setDropdownOpen(false);
    onSearchSubmit(searchQuery);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <button type="button" className="brand-button" onClick={onGoHome}>
            <Library size={30} color="#fef6d8" aria-hidden="true" />
            <div>
              <div className="brand-title">The Library Stuff</div>
              <div className="brand-subtitle">Personal Virtual Bookshelf</div>
            </div>
          </button>

          <div className="header-controls">
            <div className="search-wrapper" ref={wrapperRef} onKeyDown={handleKeyDown}>
              <form className="search-form" onSubmit={handleSubmit} role="search">
                <label htmlFor="header-book-search" className="sr-only">
                  Search books by title, author, or ISBN
                </label>
                <input
                  id="header-book-search"
                  type="text"
                  className="search-input"
                  placeholder="Search title, author, or ISBN..."
                  value={searchQuery}
                  onFocus={() => searchQuery.trim() && setDropdownOpen(true)}
                  onChange={(e) => {
                    onSearchQueryChange(e.target.value);
                    setDropdownOpen(true);
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="search-clear-btn"
                    aria-label="Clear search"
                    onClick={() => {
                      onSearchQueryChange('');
                      setDropdownOpen(false);
                    }}
                  >
                    <X size={15} />
                  </button>
                )}
                <button type="submit" className="search-submit-btn" aria-label="Search catalog">
                  <Search size={16} />
                </button>
              </form>

              <SearchDropdown
                isOpen={dropdownOpen}
                query={searchQuery}
                results={dropdownResults}
                loading={dropdownLoading}
                error={dropdownError}
                onSelectBook={(book) => {
                  setDropdownOpen(false);
                  onSelectDropdownBook(book);
                }}
                onViewAll={() => {
                  setDropdownOpen(false);
                  onSearchSubmit(searchQuery);
                }}
              />
            </div>

            {user ? (
              <div className="user-badge" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <UserCheck size={16} color="#d4a437" aria-hidden="true" />
                <span>{user.name || user.email}</span>
                <button type="button" className="btn-secondary" onClick={onSignOut}>
                  Sign Out
                </button>
              </div>
            ) : (
              <button type="button" className="btn-primary" onClick={onOpenAuth}>
                <BookOpen size={16} aria-hidden="true" />
                Sign In / Join Library
              </button>
            )}
          </div>
        </div>
      </header>

      {!user && (
        <div className="guest-banner" role="region" aria-label="Guest mode notice">
          <div className="guest-banner-inner">
            <span>
              <strong>Guest mode:</strong> You can search and browse covers freely. Sign in to save books to your shelves and keep reading notes.
            </span>
            <button type="button" className="btn-link" onClick={onOpenAuth}>
              Sign In / Join Library
            </button>
          </div>
        </div>
      )}
    </>
  );
}

import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { searchBooks } from './api';
import Header from './components/Header';
import SearchResults from './components/SearchResults';

export default function App() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  const [activeView, setActiveView] = useState('shelf'); // 'shelf' | 'search'
  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [notice, setNotice] = useState('');

  const runFullSearch = async (queryText) => {
    const trimmed = (queryText || '').trim();
    if (!trimmed) return;

    setSubmittedQuery(trimmed);
    setActiveView('search');
    setSearchLoading(true);
    setSearchError('');

    try {
      const data = await searchBooks(trimmed, 20);
      setSearchResults(data.books);
    } catch (err) {
      setSearchError(err.message || 'Could not load search results. Please try again.');
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSelectDropdownBook = (book) => {
    const titleQuery = book?.title || searchQuery;
    setSearchQuery(titleQuery);
    runFullSearch(titleQuery);
  };

  const handleAddToShelf = (book, targetShelf) => {
    if (!token) {
      setNotice(`Sign in to add "${book.title}" to your "${targetShelf}" shelf. (Auth dialog comes in Phase 2.)`);
      return;
    }
    setNotice(`"${book.title}" queued for shelf "${targetShelf}" (shelf persistence comes in Phase 2).`);
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <div className="app-shell">
      <Header
        user={user}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={runFullSearch}
        onSelectDropdownBook={handleSelectDropdownBook}
        onOpenAuth={() =>
          setNotice('Sign In / Join Library dialog will be enabled in Phase 2.')
        }
        onSignOut={handleSignOut}
        onGoHome={() => setActiveView('shelf')}
      />

      <main className="main-workspace">
        {notice && (
          <div className="status-toast" role="status">
            <span>{notice}</span>
            <button type="button" className="btn-secondary" onClick={() => setNotice('')}>
              Dismiss
            </button>
          </div>
        )}

        {activeView === 'search' ? (
          <SearchResults
            query={submittedQuery}
            results={searchResults}
            loading={searchLoading}
            error={searchError}
            onRetry={() => runFullSearch(submittedQuery)}
            onAddToShelf={handleAddToShelf}
            onBackToShelf={() => setActiveView('shelf')}
          />
        ) : (
          <section className="bookcase-frame" aria-label="Bookshelf workspace">
            <h1 style={{ margin: '0 0 0.5rem', fontFamily: 'var(--font-display)', color: 'var(--accent-cream)' }}>
              Your Virtual Bookshelf
            </h1>
            <p style={{ margin: '0 0 1.25rem', color: '#e7dac6', maxWidth: '620px' }}>
              Search for any book by title, author, or ISBN using the search bar in the header to browse Open Library covers and editions.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => document.getElementById('header-book-search')?.focus()}
            >
              <Search size={16} aria-hidden="true" />
              Search the Catalog
            </button>
            <div className="shelf-plank-bar" aria-hidden="true" />
          </section>
        )}
      </main>
    </div>
  );
}

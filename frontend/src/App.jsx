import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildShelfPayload,
  deleteShelfEntry,
  fetchShelf,
  patchShelfEntry,
  saveShelfEntry,
  searchBooks,
} from './api';
import AuthDialog from './components/AuthDialog';
import Header from './components/Header';
import SearchResults from './components/SearchResults';
import Shelf from './components/Shelf';
import Sidebar, {
  SHELF_DEFINITIONS,
  computeShelfCounts,
  filterBooksForShelf,
} from './components/Sidebar';

export default function App() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [shelves, setShelves] = useState([]);
  const [shelfLoading, setShelfLoading] = useState(false);

  const [activeView, setActiveView] = useState('shelf');
  const [activeShelf, setActiveShelf] = useState('all');
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError });
  }, []);

  const loadUserShelf = useCallback(async (authToken) => {
    setShelfLoading(true);
    try {
      setShelves(await fetchShelf(authToken));
    } catch (err) {
      showToast(err.message || 'Could not load your bookshelf.', true);
    } finally {
      setShelfLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (token) loadUserShelf(token);
    else setShelves([]);
  }, [token, loadUserShelf]);

  const counts = useMemo(() => computeShelfCounts(shelves), [shelves]);
  const visibleBooks = useMemo(() => filterBooksForShelf(shelves, activeShelf), [shelves, activeShelf]);
  const activeShelfLabel = SHELF_DEFINITIONS.find((s) => s.id === activeShelf)?.label || 'All books';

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
      setSearchError(err.message || 'Could not load search results.');
      setSearchResults([]);
    } finally {
      setSearchLoading(false);
    }
  };

  const replaceEntry = (entry) => {
    setShelves((curr) => {
      const idx = curr.findIndex((b) => b.shelfEntryId === entry.shelfEntryId);
      if (idx === -1) return [entry, ...curr];
      const next = [...curr];
      next[idx] = entry;
      return next;
    });
  };

  const handleAddToShelf = async (book, targetShelf, authTokenOverride = token) => {
    if (!authTokenOverride) {
      setPendingAction({ book, targetShelf });
      setAuthOpen(true);
      return;
    }

    const payload = buildShelfPayload(book, targetShelf);
    const prevShelves = shelves;
    const optimisticEntry = {
      ...payload,
      shelfEntryId: payload.bookId,
      status: payload.status ?? '',
      owned: Boolean(payload.owned),
      wishlist: Boolean(payload.wishlist),
      favorite: Boolean(payload.favorite),
      rating: 0,
      addedAt: new Date().toISOString(),
    };

    setShelves((curr) => {
      const idx = curr.findIndex((b) => b.shelfEntryId === payload.bookId);
      if (idx === -1) return [optimisticEntry, ...curr];
      const next = [...curr];
      next[idx] = { ...next[idx], ...optimisticEntry, rating: next[idx].rating };
      return next;
    });

    try {
      const saved = await saveShelfEntry(authTokenOverride, payload);
      replaceEntry(saved);
      const label = SHELF_DEFINITIONS.find((s) => s.id === targetShelf)?.label || targetShelf;
      showToast(`Saved "${saved.title}" to ${label}.`);
    } catch (err) {
      setShelves(prevShelves);
      showToast(err.message || 'Could not save book to shelf.', true);
    }
  };

  const applyOptimisticPatch = async (book, updates) => {
    if (!token) return setAuthOpen(true);
    const prevShelves = shelves;
    setShelves((curr) =>
      curr.map((b) => (b.shelfEntryId === book.shelfEntryId ? { ...b, ...updates } : b))
    );
    try {
      replaceEntry(await patchShelfEntry(token, book.shelfEntryId, updates));
    } catch (err) {
      setShelves(prevShelves);
      showToast(err.message || 'Could not update book.', true);
    }
  };

  const handleRemoveBook = async (book) => {
    if (!token) return setAuthOpen(true);
    const prevShelves = shelves;
    setShelves((curr) => curr.filter((b) => b.shelfEntryId !== book.shelfEntryId));
    try {
      await deleteShelfEntry(token, book.shelfEntryId);
      showToast(`Removed "${book.title}" from your shelf.`);
    } catch (err) {
      setShelves(prevShelves);
      showToast(err.message || 'Could not remove book.', true);
    }
  };

  const handleAuthSuccess = async (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    if (pendingAction) {
      const { book, targetShelf } = pendingAction;
      setPendingAction(null);
      await handleAddToShelf(book, targetShelf, newToken);
    }
  };

  return (
    <div className="app-shell">
      <Header
        user={user}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={runFullSearch}
        onSelectDropdownBook={(book) => {
          const title = book?.title || searchQuery;
          setSearchQuery(title);
          runFullSearch(title);
        }}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={() => { setToken(null); setUser(null); setShelves([]); }}
        onGoHome={() => setActiveView('shelf')}
      />

      <main className="main-workspace">
        {toast && (
          <div className={`status-toast ${toast.isError ? 'error' : ''}`} role="status">
            <span>{toast.message}</span>
            <button type="button" className="btn-secondary" onClick={() => setToast(null)}>Dismiss</button>
          </div>
        )}

        {activeView === 'search' ? (
          <SearchResults
            query={submittedQuery}
            results={searchResults}
            loading={searchLoading}
            error={searchError}
            onRetry={() => runFullSearch(submittedQuery)}
            onAddToShelf={(book, shelf) => handleAddToShelf(book, shelf)}
            onBackToShelf={() => setActiveView('shelf')}
          />
        ) : (
          <div className="library-layout">
            <Sidebar
              activeShelf={activeShelf}
              counts={counts}
              onSelectShelf={setActiveShelf}
              onShareClick={() => showToast('Shareable shelf links will be available in a future update.')}
            />
            <Shelf
              shelfLabel={activeShelfLabel}
              books={visibleBooks}
              loading={shelfLoading}
              onSelectBook={(book) => showToast(`"${book.title}" details & notes modal will open here in Phase 3.`)}
              onMoveShelf={(book, status) => applyOptimisticPatch(book, { status })}
              onRate={(book, rating) => applyOptimisticPatch(book, { rating })}
              onToggleFlag={(book, flag) => applyOptimisticPatch(book, { [flag]: !book[flag] })}
              onRemove={handleRemoveBook}
              onBrowseCatalog={() => {
                if (searchResults.length > 0) setActiveView('search');
                else document.getElementById('header-book-search')?.focus();
              }}
            />
          </div>
        )}
      </main>

      <AuthDialog
        isOpen={authOpen}
        onClose={() => { setAuthOpen(false); setPendingAction(null); }}
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}

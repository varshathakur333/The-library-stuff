import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  buildShelfPayload,
  deleteNote,
  deleteShelfEntry,
  fetchNotes,
  fetchShelf,
  getTrendingBooks,
  mergeOptimisticEntry,
  patchShelfEntry,
  replaceShelfEntry,
  saveShelfEntry,
  searchBooks,
  stripWorkPrefix,
} from './api';
import AuthDialog from './components/AuthDialog';
import BookModal from './components/BookModal';
import Header from './components/Header';
import NotesPanel from './components/NotesPanel';
import SearchResults from './components/SearchResults';
import Shelf from './components/Shelf';
import Sidebar, { SHELF_DEFINITIONS, computeShelfCounts, filterBooksForShelf } from './components/Sidebar';
import TrendingShelf from './components/TrendingShelf';

export default function App() {
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);
  const [shelves, setShelves] = useState([]);
  const [shelfLoading, setShelfLoading] = useState(false);

  const [trendingBooks, setTrendingBooks] = useState([]);
  const [trendingLoading, setTrendingLoading] = useState(false);
  const [trendingError, setTrendingError] = useState('');

  const [allNotes, setAllNotes] = useState([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');

  const [activeView, setActiveView] = useState('shelf'); // 'shelf' | 'search' | 'notes'
  const [activeShelf, setActiveShelf] = useState('all');
  const [selectedBook, setSelectedBook] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, isError = false) => setToast({ message, isError }), []);

  const loadTrending = useCallback(async () => {
    setTrendingLoading(true);
    setTrendingError('');
    try { setTrendingBooks(await getTrendingBooks()); }
    catch (err) { setTrendingError(err.message || 'Unable to load popular books.'); }
    finally { setTrendingLoading(false); }
  }, []);

  useEffect(() => { loadTrending(); }, [loadTrending]);

  const loadUserShelf = useCallback(async (authToken) => {
    setShelfLoading(true);
    try { setShelves(await fetchShelf(authToken)); }
    catch (err) { showToast(err.message || 'Could not load your bookshelf.', true); }
    finally { setShelfLoading(false); }
  }, [showToast]);

  useEffect(() => {
    if (token) loadUserShelf(token);
    else { setShelves([]); setAllNotes([]); }
  }, [token, loadUserShelf]);

  const loadAllNotes = useCallback(async () => {
    if (!token) return;
    setNotesLoading(true);
    setNotesError('');
    try { setAllNotes(await fetchNotes(token)); }
    catch (err) { setNotesError(err.message || 'Could not load reading notes.'); }
    finally { setNotesLoading(false); }
  }, [token]);

  const counts = useMemo(() => computeShelfCounts(shelves), [shelves]);
  const visibleBooks = useMemo(() => filterBooksForShelf(shelves, activeShelf), [shelves, activeShelf]);
  const activeShelfLabel = SHELF_DEFINITIONS.find((s) => s.id === activeShelf)?.label || 'All books';

  const bookLookup = useMemo(() => {
    const map = {};
    shelves.forEach((b) => { map[b.shelfEntryId] = b; });
    return map;
  }, [shelves]);

  const selectedShelfEntry = useMemo(() => {
    if (!selectedBook) return null;
    const id = stripWorkPrefix(selectedBook.bookId || selectedBook.key);
    return shelves.find((b) => b.shelfEntryId === id || b.bookId === id) || null;
  }, [selectedBook, shelves]);

  const runFullSearch = async (queryText) => {
    const trimmed = (queryText || '').trim();
    if (!trimmed) return;
    setSubmittedQuery(trimmed);
    setActiveView('search');
    setSearchLoading(true);
    setSearchError('');
    try { setSearchResults((await searchBooks(trimmed, 20)).books); }
    catch (err) { setSearchError(err.message || 'Could not load search results.'); setSearchResults([]); }
    finally { setSearchLoading(false); }
  };

  const handleAddToShelf = async (book, targetShelf, authTokenOverride = token) => {
    if (!authTokenOverride) { setPendingAction({ book, targetShelf }); setAuthOpen(true); return; }
    const payload = buildShelfPayload(book, targetShelf);
    const prev = shelves;
    setShelves((curr) => mergeOptimisticEntry(curr, payload));
    try {
      const saved = await saveShelfEntry(authTokenOverride, payload);
      setShelves((curr) => replaceShelfEntry(curr, saved));
      const label = SHELF_DEFINITIONS.find((s) => s.id === targetShelf)?.label || targetShelf;
      showToast(`Saved "${saved.title}" to ${label}.`);
    } catch (err) {
      setShelves(prev);
      showToast(err.message || 'Could not save book to shelf.', true);
    }
  };

  const applyOptimisticPatch = async (book, updates) => {
    if (!token) return setAuthOpen(true);
    const prev = shelves;
    setShelves((curr) => curr.map((b) => (b.shelfEntryId === book.shelfEntryId ? { ...b, ...updates } : b)));
    try {
      const saved = await patchShelfEntry(token, book.shelfEntryId, updates);
      setShelves((curr) => replaceShelfEntry(curr, saved));
    } catch (err) {
      setShelves(prev);
      showToast(err.message || 'Could not update book.', true);
    }
  };

  const handleRemoveBook = async (book) => {
    if (!token) return setAuthOpen(true);
    const prev = shelves;
    setShelves((curr) => curr.filter((b) => b.shelfEntryId !== book.shelfEntryId));
    try {
      await deleteShelfEntry(token, book.shelfEntryId);
      showToast(`Removed "${book.title}" from your shelf.`);
    } catch (err) {
      setShelves(prev);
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

  const showTrendingSection = !user || (shelves.length === 0 && !shelfLoading);

  return (
    <div className="app-shell">
      <Header
        user={user}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={runFullSearch}
        onSelectDropdownBook={(book) => setSelectedBook(book)}
        onOpenAuth={() => setAuthOpen(true)}
        onSignOut={() => { setToken(null); setUser(null); setShelves([]); setAllNotes([]); }}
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
            onSelectBook={(book) => setSelectedBook(book)}
            onBackToShelf={() => setActiveView('shelf')}
          />
        ) : (
          <div className="library-layout">
            <Sidebar
              activeView={activeView}
              activeShelf={activeShelf}
              counts={counts}
              onSelectShelf={(id) => { setActiveShelf(id); setActiveView('shelf'); }}
              onSelectNotes={() => { setActiveView('notes'); if (token) loadAllNotes(); }}
              onShareClick={() => showToast('Public shelf sharing links are coming soon.')}
            />
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {activeView === 'notes' ? (
                !token ? (
                  <section className="notes-section-standalone" aria-label="Reading notes sign-in required">
                    <h1 className="notes-heading">Recent Reading Notes</h1>
                    <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                      Sign in to save quotes, page citations, and reflections across your bookshelf.
                    </p>
                    <button type="button" className="btn-primary" onClick={() => setAuthOpen(true)}>
                      Sign In / Join Library
                    </button>
                  </section>
                ) : (
                  <NotesPanel
                    notes={allNotes}
                    loading={notesLoading}
                    error={notesError}
                    bookLookup={bookLookup}
                    standalone
                    onRetry={loadAllNotes}
                    onDeleteNote={async (noteId) => {
                      await deleteNote(token, noteId);
                      setAllNotes((curr) => curr.filter((n) => n.noteId !== noteId));
                    }}
                    onOpenBook={(book) => setSelectedBook(book)}
                  />
                )
              ) : (
                <>
                  {(!showTrendingSection || user || activeShelf !== 'all') && (
                    <Shelf
                      shelfLabel={activeShelfLabel}
                      books={visibleBooks}
                      loading={shelfLoading}
                      onSelectBook={(book) => setSelectedBook(book)}
                      onMoveShelf={(book, status) => applyOptimisticPatch(book, { status })}
                      onRate={(book, rating) => applyOptimisticPatch(book, { rating })}
                      onToggleFlag={(book, flag) => applyOptimisticPatch(book, { [flag]: !book[flag] })}
                      onRemove={handleRemoveBook}
                      onBrowseCatalog={() => {
                        if (searchResults.length > 0) setActiveView('search');
                        else document.getElementById('header-book-search')?.focus();
                      }}
                    />
                  )}
                  {showTrendingSection && (
                    <TrendingShelf
                      books={trendingBooks}
                      loading={trendingLoading}
                      error={trendingError}
                      onRetry={loadTrending}
                      onSelectBook={(book) => setSelectedBook(book)}
                      onAddBook={(book, shelf) => handleAddToShelf(book, shelf)}
                    />
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </main>

      <BookModal
        book={selectedBook}
        shelfEntry={selectedShelfEntry}
        token={token}
        onClose={() => setSelectedBook(null)}
        onOpenAuth={() => setAuthOpen(true)}
        onAddToShelf={(book, shelf) => handleAddToShelf(book, shelf)}
        onUpdateShelf={applyOptimisticPatch}
      />

      <AuthDialog
        isOpen={authOpen}
        onClose={() => { setAuthOpen(false); setPendingAction(null); }}
        onAuthSuccess={handleAuthSuccess}
      />
    </div>
  );
}

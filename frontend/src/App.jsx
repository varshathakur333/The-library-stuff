import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Search,
  Bookmark,
  CheckCircle,
  Clock,
  Plus,
  Trash2,
  Cpu,
  UserCheck,
  Library,
  BookMarked,
  SlidersHorizontal,
  ChevronRight,
  Quote,
  Sparkles,
  ExternalLink,
  Edit3,
} from 'lucide-react';

export default function App() {
  // Requirement: JWT stored strictly in memory (React state)
  const [token, setToken] = useState(null);
  const [user, setUser] = useState(null);

  // Shelves and Notes state
  const [shelves, setShelves] = useState([]);
  const [notes, setNotes] = useState([]);

  // Search & Catalog state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [trendingBooks, setTrendingBooks] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);

  // UI Navigation & View state
  const [activeTab, setActiveTab] = useState('shelfari'); // 'shelfari' | 'search' | 'notes' | 'ops'
  const [shelfFilter, setShelfFilter] = useState('all'); // 'all' | 'reading' | 'want-to-read' | 'read'
  const [viewMode, setViewMode] = useState('shelf'); // 'shelf' (wooden) | 'table' (list)

  // Modals state
  const [selectedBook, setSelectedBook] = useState(null);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authForm, setAuthForm] = useState({ email: '', password: '', name: '' });
  const [authError, setAuthError] = useState('');

  // Form states for Book Details Modal
  const [progressInput, setProgressInput] = useState(0);
  const [newNoteForm, setNewNoteForm] = useState({
    type: 'reflection',
    content: '',
    pageNumber: '',
  });
  const [cpuBenchData, setCpuBenchData] = useState(null);

  // 1. Initial Load: Fetch Trending Books for the Library catalog
  useEffect(() => {
    fetchTrending();
  }, []);

  // 2. When token changes in memory: fetch user profile, shelves, and notes
  useEffect(() => {
    if (token) {
      fetchUserProfile();
      fetchShelf();
      fetchAllNotes();
    } else {
      setUser(null);
      setShelves([]);
      setNotes([]);
    }
  }, [token]);

  // Sync modal progress input when selected book changes
  useEffect(() => {
    if (selectedBook) {
      setProgressInput(selectedBook.progressPages || 0);
    }
  }, [selectedBook]);

  // --- API Calls ---

  const fetchTrending = async () => {
    try {
      const res = await fetch('/api/trending');
      if (res.ok) {
        const data = await res.json();
        setTrendingBooks(data.works || []);
      }
    } catch (err) {
      console.warn('Could not fetch trending books:', err);
    }
  };

  const fetchUserProfile = async () => {
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        setToken(null);
      }
    } catch (err) {
      console.error('Failed to fetch profile:', err);
    }
  };

  const fetchShelf = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/shelf', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setShelves(data.entries || []);
      }
    } catch (err) {
      console.error('Failed to fetch shelf entries:', err);
    }
  };

  const fetchAllNotes = async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/notes', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setNotes(data.notes || []);
        if (data._cpuLoadBench) setCpuBenchData(data._cpuLoadBench);
      }
    } catch (err) {
      console.error('Failed to fetch notes:', err);
    }
  };

  // Search using exact /api/search endpoint with parameter ?q=
  const handleSearch = async (e) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoadingSearch(true);
    setActiveTab('search');
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(searchQuery.trim())}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.docs || []);
      } else {
        // Fallback check to /api/proxy/search if needed
        const fallback = await fetch(`/api/proxy/search?q=${encodeURIComponent(searchQuery.trim())}`);
        if (fallback.ok) {
          const fallbackData = await fallback.json();
          setSearchResults(fallbackData.docs || []);
        }
      }
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setLoadingSearch(false);
    }
  };

  // Add or Move Book on Shelf: POST /api/shelf
  const handleSaveShelf = async (bookData, targetStatus, updatedProgress = null) => {
    if (!token) {
      setShowAuthModal(true);
      return;
    }

    const bookId = bookData.bookId || (bookData.key ? bookData.key.replace('/works/', '') : `book_${Date.now()}`);
    const title = bookData.title;
    const author = Array.isArray(bookData.author_name)
      ? bookData.author_name.join(', ')
      : bookData.author || 'Unknown Author';
    const coverUrl =
      bookData.coverUrl ||
      (bookData.cover_i ? `https://covers.openlibrary.org/b/id/${bookData.cover_i}-M.jpg` : '');
    const totalPages = Number(bookData.totalPages || bookData.number_of_pages_median || 250);
    const progressPages =
      updatedProgress !== null ? Number(updatedProgress) : Number(bookData.progressPages || 0);

    try {
      const res = await fetch('/api/shelf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          bookId,
          title,
          author,
          coverUrl,
          status: targetStatus,
          progressPages,
          totalPages,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        await fetchShelf();
        if (selectedBook) {
          setSelectedBook(data.entry);
        }
      }
    } catch (err) {
      console.error('Failed to update shelf entry:', err);
    }
  };

  // Remove Book from Shelf: DELETE /api/shelf/:id
  const handleRemoveFromShelf = async (shelfEntryId) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/shelf/${shelfEntryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await fetchShelf();
        if (selectedBook?.shelfEntryId === shelfEntryId) {
          setSelectedBook(null);
        }
      }
    } catch (err) {
      console.error('Failed to remove book from shelf:', err);
    }
  };

  // Create Note with Page Number: POST /api/notes (triggers CPU work for HPA measurement)
  const handleCreateNote = async (e) => {
    e.preventDefault();
    if (!token) {
      setShowAuthModal(true);
      return;
    }
    if (!newNoteForm.content.trim()) return;

    const shelfEntryId = selectedBook?.shelfEntryId || 'general';

    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          shelfEntryId,
          type: newNoteForm.type,
          content: newNoteForm.content,
          pageNumber: Number(newNoteForm.pageNumber) || 0,
          work: 15000, // PBKDF2 iterations for HPA autoscaling demonstration
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setNewNoteForm({ type: 'reflection', content: '', pageNumber: '' });
        if (data._cpuLoadBench) setCpuBenchData(data._cpuLoadBench);
        await fetchAllNotes();
      }
    } catch (err) {
      console.error('Failed to create note:', err);
    }
  };

  // Delete Note: DELETE /api/notes/:id
  const handleDeleteNote = async (noteId) => {
    if (!token) return;
    try {
      const res = await fetch(`/api/notes/${noteId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await fetchAllNotes();
      }
    } catch (err) {
      console.error('Failed to delete note:', err);
    }
  };

  // Auth: Register or Login with JWT stored in memory
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm),
      });

      const data = await res.json();
      if (res.ok && data.token) {
        // Stored purely in memory (React state)
        setToken(data.token);
        setUser(data.user);
        setShowAuthModal(false);
        setAuthForm({ email: '', password: '', name: '' });
      } else {
        setAuthError(data.error || 'Authentication failed');
      }
    } catch (err) {
      setAuthError('Network error connecting to auth service: ' + err.message);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setShelves([]);
    setNotes([]);
  };

  // Group books by the 3 shelves
  const readingShelf = shelves.filter((b) => b.status === 'reading');
  const wantToReadShelf = shelves.filter((b) => b.status === 'want-to-read');
  const readShelf = shelves.filter((b) => b.status === 'read');

  // Filtered notes for currently selected book
  const selectedBookNotes = selectedBook
    ? notes.filter((n) => n.shelfEntryId === selectedBook.shelfEntryId)
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Shelfari Header */}
      <header className="library-header">
        <div className="header-container">
          <div className="brand-section" onClick={() => setActiveTab('shelfari')}>
            <Library size={32} color="#fef08a" />
            <div>
              <div className="brand-title">The Library Stuff</div>
              <div className="brand-subtitle">Shelfari Virtual Bookshelf • k3s on AWS Free Tier</div>
            </div>
          </div>

          <div className="header-actions">
            {user ? (
              <div className="user-badge">
                <UserCheck size={16} color="#d4af37" />
                <span>
                  <strong>{user.name || user.email}</strong> • Goal: {user.readingGoal || 12} books
                </span>
                <button
                  className="btn-wood"
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', marginLeft: '0.5rem' }}
                  onClick={handleLogout}
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <button className="btn-brass" onClick={() => setShowAuthModal(true)}>
                <BookOpen size={16} />
                Sign In / Join Library
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Body */}
      <main className="bookcase-wrapper">
        {/* Navigation & Search Toolbar */}
        <div className="shelfari-toolbar">
          <div className="toolbar-tabs">
            <button
              className={`toolbar-tab ${activeTab === 'shelfari' ? 'active' : ''}`}
              onClick={() => setActiveTab('shelfari')}
            >
              <Library size={15} />
              My Bookshelf ({shelves.length})
            </button>
            <button
              className={`toolbar-tab ${activeTab === 'search' ? 'active' : ''}`}
              onClick={() => setActiveTab('search')}
            >
              <Search size={15} />
              Book Catalog & Search
            </button>
            <button
              className={`toolbar-tab ${activeTab === 'notes' ? 'active' : ''}`}
              onClick={() => setActiveTab('notes')}
            >
              <Quote size={15} />
              Notes & Reflections ({notes.length})
            </button>
            <button
              className={`toolbar-tab ${activeTab === 'ops' ? 'active' : ''}`}
              onClick={() => setActiveTab('ops')}
            >
              <Cpu size={15} />
              Cloud Architecture & HPA
            </button>
          </div>

          {/* Catalog Search Form using /api/search */}
          <form onSubmit={handleSearch} className="catalog-search-form">
            <input
              type="text"
              className="catalog-search-input"
              placeholder="Search library catalog..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button type="submit" className="btn-brass" style={{ padding: '0.35rem 0.7rem' }}>
              <Search size={14} />
            </button>
          </form>
        </div>

        {/* --- VIEW 1: SHELFARI WOODEN BOOKCASE --- */}
        {activeTab === 'shelfari' && (
          <div className="wooden-bookcase">
            {/* Shelf Filter and View Mode Switcher */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '1.5rem',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {['all', 'reading', 'want-to-read', 'read'].map((filter) => (
                  <button
                    key={filter}
                    className={`shelf-btn ${shelfFilter === filter ? 'active' : ''}`}
                    onClick={() => setShelfFilter(filter)}
                  >
                    {filter === 'all'
                      ? 'All Shelves'
                      : filter === 'reading'
                      ? 'Currently Reading'
                      : filter === 'want-to-read'
                      ? 'Want to Read'
                      : 'I Have Read'}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  className={`shelf-btn ${viewMode === 'shelf' ? 'active' : ''}`}
                  onClick={() => setViewMode('shelf')}
                >
                  <Library size={13} /> Shelf View
                </button>
                <button
                  className={`shelf-btn ${viewMode === 'table' ? 'active' : ''}`}
                  onClick={() => setViewMode('table')}
                >
                  <SlidersHorizontal size={13} /> List View
                </button>
              </div>
            </div>

            {/* Guest notice if not authenticated */}
            {!token && (
              <div
                style={{
                  background: 'rgba(212, 175, 55, 0.15)',
                  border: '1px solid var(--brass-base)',
                  borderRadius: '4px',
                  padding: '0.75rem 1rem',
                  color: 'var(--brass-light)',
                  marginBottom: '1.5rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span>
                  📖 <strong>Guest Browsing Mode:</strong> Sign in with JWT authentication to save and
                  persist your shelves and notes to the server.
                </span>
                <button
                  className="btn-brass"
                  style={{ padding: '0.3rem 0.75rem', fontSize: '0.8rem' }}
                  onClick={() => setShowAuthModal(true)}
                >
                  Sign In
                </button>
              </div>
            )}

            {/* WOODEN SHELVES VIEW */}
            {viewMode === 'shelf' && (
              <div>
                {/* 1. CURRENTLY READING SHELF */}
                {(shelfFilter === 'all' || shelfFilter === 'reading') && (
                  <div className="shelf-unit">
                    <div className="brass-plate-header">
                      <div className="brass-plate">
                        <div className="brass-screw"></div>
                        <span>Currently Reading</span>
                        <div className="brass-screw"></div>
                      </div>
                      <span className="shelf-count">{readingShelf.length} books</span>
                    </div>

                    <div className="books-on-shelf">
                      {readingShelf.length === 0 ? (
                        <div className="empty-shelf-slate">
                          No books currently on your reading table. Search the catalog to start a new book!
                        </div>
                      ) : (
                        readingShelf.map((book) => (
                          <div
                            key={book.shelfEntryId}
                            className="shelfari-book-card"
                            onClick={() => setSelectedBook(book)}
                          >
                            <div className="book-cover-3d">
                              {book.coverUrl ? (
                                <img src={book.coverUrl} alt={book.title} />
                              ) : (
                                <div className="book-fallback-cover">
                                  <strong>{book.title}</strong>
                                  <span style={{ fontSize: '0.65rem', marginTop: 4 }}>{book.author}</span>
                                </div>
                              )}
                            </div>
                            <span className="book-progress-tag">
                              {book.progressPages}/{book.totalPages} p.
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="wooden-shelf-ledge"></div>
                  </div>
                )}

                {/* 2. WANT TO READ SHELF */}
                {(shelfFilter === 'all' || shelfFilter === 'want-to-read') && (
                  <div className="shelf-unit">
                    <div className="brass-plate-header">
                      <div className="brass-plate">
                        <div className="brass-screw"></div>
                        <span>Plan to Read</span>
                        <div className="brass-screw"></div>
                      </div>
                      <span className="shelf-count">{wantToReadShelf.length} books</span>
                    </div>

                    <div className="books-on-shelf">
                      {wantToReadShelf.length === 0 ? (
                        <div className="empty-shelf-slate">
                          Your wishlist is empty. Add titles you wish to read next!
                        </div>
                      ) : (
                        wantToReadShelf.map((book) => (
                          <div
                            key={book.shelfEntryId}
                            className="shelfari-book-card"
                            onClick={() => setSelectedBook(book)}
                          >
                            <div className="book-cover-3d">
                              {book.coverUrl ? (
                                <img src={book.coverUrl} alt={book.title} />
                              ) : (
                                <div className="book-fallback-cover">
                                  <strong>{book.title}</strong>
                                  <span style={{ fontSize: '0.65rem', marginTop: 4 }}>{book.author}</span>
                                </div>
                              )}
                            </div>
                            <span className="book-progress-tag">Want to Read</span>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="wooden-shelf-ledge"></div>
                  </div>
                )}

                {/* 3. READ / FINISHED SHELF */}
                {(shelfFilter === 'all' || shelfFilter === 'read') && (
                  <div className="shelf-unit">
                    <div className="brass-plate-header">
                      <div className="brass-plate">
                        <div className="brass-screw"></div>
                        <span>I Have Read</span>
                        <div className="brass-screw"></div>
                      </div>
                      <span className="shelf-count">{readShelf.length} books</span>
                    </div>

                    <div className="books-on-shelf">
                      {readShelf.length === 0 ? (
                        <div className="empty-shelf-slate">
                          No finished books logged yet. Record your completed titles and reflections!
                        </div>
                      ) : (
                        readShelf.map((book) => (
                          <div
                            key={book.shelfEntryId}
                            className="shelfari-book-card"
                            onClick={() => setSelectedBook(book)}
                          >
                            <div className="book-cover-3d">
                              {book.coverUrl ? (
                                <img src={book.coverUrl} alt={book.title} />
                              ) : (
                                <div className="book-fallback-cover">
                                  <strong>{book.title}</strong>
                                  <span style={{ fontSize: '0.65rem', marginTop: 4 }}>{book.author}</span>
                                </div>
                              )}
                            </div>
                            <span
                              className="book-progress-tag"
                              style={{ background: 'rgba(20, 83, 45, 0.85)', color: '#86efac' }}
                            >
                              ✓ Completed
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                    <div className="wooden-shelf-ledge"></div>
                  </div>
                )}
              </div>
            )}

            {/* LIST / TABLE VIEW */}
            {viewMode === 'table' && (
              <table className="shelf-table-view">
                <thead>
                  <tr>
                    <th>Cover</th>
                    <th>Title & Author</th>
                    <th>Shelf Status</th>
                    <th>Reading Progress</th>
                    <th>Notes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shelves.length === 0 ? (
                    <tr>
                      <td colSpan="6" style={{ textAlign: 'center', padding: '2rem' }}>
                        No books on your shelves yet.
                      </td>
                    </tr>
                  ) : (
                    shelves.map((b) => {
                      const bNotes = notes.filter((n) => n.shelfEntryId === b.shelfEntryId);
                      const pct = b.totalPages > 0 ? Math.round((b.progressPages / b.totalPages) * 100) : 0;
                      return (
                        <tr key={b.shelfEntryId}>
                          <td style={{ width: 60 }}>
                            <div
                              style={{ width: 45, height: 65, borderRadius: 2, overflow: 'hidden' }}
                              onClick={() => setSelectedBook(b)}
                            >
                              {b.coverUrl ? (
                                <img
                                  src={b.coverUrl}
                                  alt={b.title}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                />
                              ) : (
                                <div
                                  style={{
                                    background: '#3d2010',
                                    color: '#d4af37',
                                    fontSize: 8,
                                    height: '100%',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  Book
                                </div>
                              )}
                            </div>
                          </td>
                          <td>
                            <strong
                              style={{ cursor: 'pointer', color: '#2b1509' }}
                              onClick={() => setSelectedBook(b)}
                            >
                              {b.title}
                            </strong>
                            <div style={{ fontSize: '0.8rem', color: '#6e5441' }}>{b.author}</div>
                          </td>
                          <td>
                            <span
                              className="shelf-btn active"
                              style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                            >
                              {b.status}
                            </span>
                          </td>
                          <td>
                            {b.progressPages} / {b.totalPages} p. ({pct}%)
                          </td>
                          <td>{bNotes.length} notes</td>
                          <td>
                            <button
                              className="btn-wood"
                              style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', marginRight: 4 }}
                              onClick={() => setSelectedBook(b)}
                            >
                              View / Edit
                            </button>
                            <button
                              className="btn-danger-outline"
                              style={{ padding: '0.2rem 0.4rem', fontSize: '0.7rem' }}
                              onClick={() => handleRemoveFromShelf(b.shelfEntryId)}
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* --- VIEW 2: SEARCH & CATALOG --- */}
        {activeTab === 'search' && (
          <div className="wooden-bookcase">
            <div className="brass-plate-header">
              <div className="brass-plate">
                <div className="brass-screw"></div>
                <span>
                  {searchResults.length > 0
                    ? `Catalog Results for "${searchQuery}" (${searchResults.length})`
                    : 'Library Recommendations & Trending Books'}
                </span>
                <div className="brass-screw"></div>
              </div>
            </div>

            {loadingSearch && (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--brass-light)' }}>
                Searching Open Library catalog via proxy cache...
              </div>
            )}

            <div className="search-catalog-grid">
              {(searchResults.length > 0 ? searchResults : trendingBooks).map((item) => {
                const bookKey = item.key;
                const title = item.title;
                const author = Array.isArray(item.author_name)
                  ? item.author_name.join(', ')
                  : item.author_name || 'Unknown Author';
                const coverUrl = item.cover_i
                  ? `https://covers.openlibrary.org/b/id/${item.cover_i}-M.jpg`
                  : '';
                const totalPages = item.number_of_pages_median || 250;

                return (
                  <div key={bookKey} className="search-book-item">
                    <div>
                      <div
                        className="search-cover-wrap"
                        onClick={() =>
                          setSelectedBook({
                            bookId: bookKey.replace('/works/', ''),
                            title,
                            author,
                            coverUrl,
                            totalPages,
                            progressPages: 0,
                            status: 'want-to-read',
                          })
                        }
                      >
                        {coverUrl ? (
                          <img src={coverUrl} alt={title} />
                        ) : (
                          <div className="book-fallback-cover">
                            <strong>{title}</strong>
                            <span style={{ fontSize: '0.7rem' }}>{author}</span>
                          </div>
                        )}
                      </div>
                      <h4
                        style={{
                          fontSize: '0.95rem',
                          fontFamily: 'var(--font-serif)',
                          marginBottom: '0.25rem',
                          color: '#2a1608',
                        }}
                      >
                        {title}
                      </h4>
                      <p style={{ fontSize: '0.8rem', color: '#6e5441', marginBottom: '0.5rem' }}>
                        {author}
                      </p>
                      <p style={{ fontSize: '0.75rem', color: '#8c7662' }}>
                        Published: {item.first_publish_year || 'N/A'} • ~{totalPages} pages
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: '0.35rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                      <button
                        className="shelf-btn"
                        style={{ flex: 1, fontSize: '0.72rem', padding: '0.3rem' }}
                        onClick={() =>
                          handleSaveShelf(
                            { bookId: bookKey.replace('/works/', ''), title, author, coverUrl, totalPages },
                            'want-to-read'
                          )
                        }
                      >
                        + Want to Read
                      </button>
                      <button
                        className="shelf-btn active"
                        style={{ flex: 1, fontSize: '0.72rem', padding: '0.3rem' }}
                        onClick={() =>
                          handleSaveShelf(
                            { bookId: bookKey.replace('/works/', ''), title, author, coverUrl, totalPages },
                            'reading'
                          )
                        }
                      >
                        + Start Reading
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* --- VIEW 3: JOURNAL NOTES & REFLECTIONS --- */}
        {activeTab === 'notes' && (
          <div className="wooden-bookcase">
            <div className="brass-plate-header">
              <div className="brass-plate">
                <div className="brass-screw"></div>
                <span>Reader Journal, Quotes & Reflections</span>
                <div className="brass-screw"></div>
              </div>
              <span className="shelf-count">{notes.length} total entries</span>
            </div>

            {notes.length === 0 ? (
              <div className="empty-shelf-slate" style={{ padding: '4rem 1rem' }}>
                <Quote size={40} style={{ opacity: 0.4, marginBottom: '1rem' }} />
                <p>No reading reflections or quotes recorded yet.</p>
                <p style={{ fontSize: '0.85rem', marginTop: 4 }}>
                  Select any book on your shelves to record insights with page citations!
                </p>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
                {notes.map((n) => (
                  <div key={n.noteId} className={`note-card ${n.type}`}>
                    <div className="note-meta">
                      <span>
                        <strong>{n.type === 'quote' ? '📜 Direct Quote' : '💡 Reflection'}</strong>
                        {n.pageNumber > 0 && ` • Page ${n.pageNumber}`}
                      </span>
                      <button
                        className="btn-danger-outline"
                        style={{ padding: '0.15rem 0.35rem', fontSize: '0.7rem' }}
                        onClick={() => handleDeleteNote(n.noteId)}
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                    <div className="note-content-text">
                      {n.type === 'quote' ? `"${n.content}"` : n.content}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#9c8a78', marginTop: '0.5rem' }}>
                      Logged: {new Date(n.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* --- VIEW 4: CLOUD ARCHITECTURE & OBSERVABILITY --- */}
        {activeTab === 'ops' && (
          <div className="wooden-bookcase" style={{ color: 'var(--parchment-light)' }}>
            <div className="brass-plate-header">
              <div className="brass-plate">
                <div className="brass-screw"></div>
                <span>Kubernetes & Free-Tier Observability</span>
                <div className="brass-screw"></div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginTop: '1rem' }}>
              <div style={{ background: 'rgba(0,0,0,0.5)', padding: '1.5rem', borderRadius: 6, border: '1px solid var(--brass-dark)' }}>
                <h3 style={{ color: 'var(--brass-light)', marginBottom: '0.75rem', fontFamily: 'var(--font-display)' }}>
                  HPA Autoscaling Target
                </h3>
                <p style={{ fontSize: '0.9rem', color: '#c9b09a', lineHeight: 1.5 }}>
                  Horizontal Pod Autoscaler scales the backend deployment between <strong>2 and 6 replicas</strong> on a single k3s node when average CPU crosses <strong>70%</strong>.
                </p>
                {cpuBenchData && (
                  <div style={{ marginTop: '1rem', background: 'rgba(212, 175, 55, 0.1)', padding: '0.75rem', borderRadius: 4, border: '1px solid var(--brass-base)' }}>
                    <div style={{ color: 'var(--brass-light)', fontWeight: 'bold', fontSize: '0.85rem' }}>Latest Synthetic CPU Load:</div>
                    <div style={{ fontSize: '0.8rem', color: '#fff' }}>Cycles: {cpuBenchData.iterations} PBKDF2 hashes</div>
                    <div style={{ fontSize: '0.8rem', color: '#fff' }}>Calculation Duration: {cpuBenchData.durationMs} ms</div>
                  </div>
                )}
              </div>

              <div style={{ background: 'rgba(0,0,0,0.5)', padding: '1.5rem', borderRadius: 6, border: '1px solid var(--brass-dark)' }}>
                <h3 style={{ color: 'var(--brass-light)', marginBottom: '0.75rem', fontFamily: 'var(--font-display)' }}>
                  AWS Free Tier Guardrails
                </h3>
                <ul style={{ fontSize: '0.85rem', color: '#c9b09a', lineHeight: 1.8, paddingLeft: '1.2rem' }}>
                  <li><strong>DynamoDB:</strong> Fixed at 5 RCU / 5 WCU (Always-Free limit is 25/25).</li>
                  <li><strong>Compute:</strong> Single EC2 t3.micro node (750 hrs/mo free tier).</li>
                  <li><strong>Traefik Ingress:</strong> Bound to Elastic IP without paid ALB/NAT Gateway.</li>
                  <li><strong>ECR & S3:</strong> 3-tag image lifecycle policy & 30-day backup expiration.</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* --- BOOK DETAILS MODAL --- */}
      {selectedBook && (
        <div className="modal-overlay" onClick={() => setSelectedBook(null)}>
          <div className="parchment-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setSelectedBook(null)}>
              ✕
            </button>

            <div className="modal-grid">
              {/* Left Column: Cover & Quick Actions */}
              <div className="modal-left-col">
                <div className="modal-book-cover">
                  {selectedBook.coverUrl ? (
                    <img src={selectedBook.coverUrl} alt={selectedBook.title} />
                  ) : (
                    <div className="book-fallback-cover">
                      <strong>{selectedBook.title}</strong>
                      <span style={{ marginTop: 6 }}>{selectedBook.author}</span>
                    </div>
                  )}
                </div>

                {selectedBook.shelfEntryId && (
                  <button
                    className="btn-danger-outline"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() => handleRemoveFromShelf(selectedBook.shelfEntryId)}
                  >
                    <Trash2 size={13} /> Remove from Bookshelf
                  </button>
                )}
              </div>

              {/* Right Column: Title, Shelf Status, Progress, and Notes */}
              <div className="modal-right-col">
                <div>
                  <h2 className="book-title-display">{selectedBook.title}</h2>
                  <div className="book-author-display">By {selectedBook.author}</div>
                </div>

                {/* Shelf Status Selection (add/move) */}
                <div className="shelf-actions-box">
                  <strong style={{ fontSize: '0.85rem', color: '#2e1709' }}>Shelf Assignment:</strong>
                  <div className="shelf-status-btn-group">
                    {['want-to-read', 'reading', 'read'].map((statusOption) => (
                      <button
                        key={statusOption}
                        className={`shelf-btn ${selectedBook.status === statusOption ? 'active' : ''}`}
                        onClick={() => handleSaveShelf(selectedBook, statusOption, progressInput)}
                      >
                        {statusOption === 'want-to-read' && <Bookmark size={13} />}
                        {statusOption === 'reading' && <Clock size={13} />}
                        {statusOption === 'read' && <CheckCircle size={13} />}
                        {statusOption === 'want-to-read'
                          ? 'Want to Read'
                          : statusOption === 'reading'
                          ? 'Currently Reading'
                          : 'I Have Read'}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reading Progress Input */}
                <div className="progress-box">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.85rem', color: '#2e1709' }}>Reading Progress:</strong>
                    <span style={{ fontSize: '0.8rem', color: '#6b5c4f' }}>
                      {selectedBook.totalPages > 0
                        ? `${Math.round((progressInput / selectedBook.totalPages) * 100)}% Complete`
                        : ''}
                    </span>
                  </div>

                  <div className="progress-input-row">
                    <span>Page</span>
                    <input
                      type="number"
                      className="num-input"
                      value={progressInput}
                      min="0"
                      max={selectedBook.totalPages || 9999}
                      onChange={(e) => setProgressInput(Number(e.target.value))}
                    />
                    <span>of {selectedBook.totalPages || 250} pages</span>

                    <button
                      className="btn-brass"
                      style={{ padding: '0.35rem 0.75rem', fontSize: '0.8rem' }}
                      onClick={() =>
                        handleSaveShelf(
                          selectedBook,
                          progressInput >= selectedBook.totalPages ? 'read' : 'reading',
                          progressInput
                        )
                      }
                    >
                      Update Page
                    </button>

                    <div style={{ display: 'flex', gap: '0.3rem', marginLeft: 'auto' }}>
                      <button
                        className="shelf-btn"
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                        onClick={() => {
                          const next = Math.min(selectedBook.totalPages, progressInput + 25);
                          setProgressInput(next);
                          handleSaveShelf(selectedBook, next >= selectedBook.totalPages ? 'read' : 'reading', next);
                        }}
                      >
                        +25p
                      </button>
                      <button
                        className="shelf-btn"
                        style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                        onClick={() => {
                          setProgressInput(selectedBook.totalPages);
                          handleSaveShelf(selectedBook, 'read', selectedBook.totalPages);
                        }}
                      >
                        Finished
                      </button>
                    </div>
                  </div>

                  <div className="progress-bar-container">
                    <div
                      className="progress-bar-fill"
                      style={{
                        width: `${
                          selectedBook.totalPages > 0
                            ? Math.min(100, Math.round((progressInput / selectedBook.totalPages) * 100))
                            : 0
                        }%`,
                      }}
                    ></div>
                  </div>
                </div>

                {/* Notes and Reflections Section */}
                <div className="modal-notes-section">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <strong style={{ fontSize: '0.95rem', color: '#2e1709', fontFamily: 'var(--font-serif)' }}>
                      Quotes & Reflections for this Book ({selectedBookNotes.length})
                    </strong>
                  </div>

                  {/* Existing Book Notes List */}
                  {selectedBookNotes.map((note) => (
                    <div key={note.noteId} className={`note-card ${note.type}`}>
                      <div className="note-meta">
                        <span>
                          <strong>{note.type === 'quote' ? '📜 Direct Quote' : '💡 Reflection'}</strong>
                          {note.pageNumber > 0 && ` • Page ${note.pageNumber}`}
                        </span>
                        <button
                          className="btn-danger-outline"
                          style={{ padding: '0.15rem 0.35rem', fontSize: '0.7rem' }}
                          onClick={() => handleDeleteNote(note.noteId)}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                      <div className="note-content-text">
                        {note.type === 'quote' ? `"${note.content}"` : note.content}
                      </div>
                    </div>
                  ))}

                  {/* Add New Note Form */}
                  <form onSubmit={handleCreateNote} className="add-note-form">
                    <strong style={{ fontSize: '0.85rem', color: '#2e1709', display: 'block', marginBottom: '0.5rem' }}>
                      Add Note / Quote:
                    </strong>
                    <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <select
                        className="shelf-btn"
                        value={newNoteForm.type}
                        onChange={(e) => setNewNoteForm({ ...newNoteForm, type: e.target.value })}
                        style={{ background: '#fff' }}
                      >
                        <option value="reflection">Personal Reflection</option>
                        <option value="quote">Direct Quote</option>
                      </select>

                      <input
                        type="number"
                        className="num-input"
                        placeholder="Page #"
                        value={newNoteForm.pageNumber}
                        onChange={(e) => setNewNoteForm({ ...newNoteForm, pageNumber: e.target.value })}
                      />
                    </div>

                    <textarea
                      className="form-textarea"
                      rows="3"
                      placeholder="Write your reflection or quote with page citation..."
                      value={newNoteForm.content}
                      onChange={(e) => setNewNoteForm({ ...newNoteForm, content: e.target.value })}
                      required
                    ></textarea>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="submit" className="btn-brass" style={{ padding: '0.4rem 0.85rem' }}>
                        <Plus size={13} /> Save Note (Measures HPA Load)
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- AUTH MODAL (MEMBERSHIP CARD) --- */}
      {showAuthModal && (
        <div className="modal-overlay" onClick={() => setShowAuthModal(false)}>
          <div className="auth-library-card" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setShowAuthModal(false)}>
              ✕
            </button>

            <div className="auth-header-stamp">
              <Library size={32} color="#997819" style={{ margin: '0 auto 0.5rem' }} />
              <div className="auth-stamp-title">
                {authMode === 'login' ? 'Library Patron Sign In' : 'New Reader Registration'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#6b5c4f', marginTop: 4 }}>
                The Library Stuff • Cloud-Native Reading Journal
              </div>
            </div>

            {authError && (
              <div
                style={{
                  background: '#fee2e2',
                  border: '1px solid #ef4444',
                  color: '#991b1b',
                  padding: '0.5rem',
                  borderRadius: 4,
                  fontSize: '0.85rem',
                  marginBottom: '1rem',
                }}
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit}>
              {authMode === 'register' && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', color: '#3b2010', marginBottom: 4 }}>
                    Reader Name:
                  </label>
                  <input
                    type="text"
                    className="auth-input"
                    placeholder="Varsha Thakur"
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  />
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#3b2010', marginBottom: 4 }}>
                  Library Email:
                </label>
                <input
                  type="email"
                  className="auth-input"
                  placeholder="reader@librarystuff.local"
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', color: '#3b2010', marginBottom: 4 }}>
                  Secret Key / Password:
                </label>
                <input
                  type="password"
                  className="auth-input"
                  placeholder="••••••••"
                  required
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                />
              </div>

              <button
                type="submit"
                className="btn-brass"
                style={{ width: '100%', justifyContent: 'center', padding: '0.7rem' }}
              >
                {authMode === 'login' ? 'Validate Patron Access' : 'Register Library Card'}
              </button>
            </form>

            <div style={{ textAlign: 'center', marginTop: '1.25rem', fontSize: '0.82rem', color: '#6b5c4f' }}>
              {authMode === 'login' ? (
                <span>
                  First time visiting?{' '}
                  <a
                    href="#register"
                    style={{ color: '#854d0e', fontWeight: 'bold' }}
                    onClick={(e) => {
                      e.preventDefault();
                      setAuthMode('register');
                      setAuthError('');
                    }}
                  >
                    Register new library card
                  </a>
                </span>
              ) : (
                <span>
                  Already a patron?{' '}
                  <a
                    href="#login"
                    style={{ color: '#854d0e', fontWeight: 'bold' }}
                    onClick={(e) => {
                      e.preventDefault();
                      setAuthMode('login');
                      setAuthError('');
                    }}
                  >
                    Sign in with existing card
                  </a>
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

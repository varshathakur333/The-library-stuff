import React, { useState, useEffect } from 'react';
import { BookOpen, Search, Bookmark, CheckCircle, Clock, Plus, Trash2, Cpu, UserCheck } from 'lucide-react';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [shelves, setShelves] = useState([]);
  const [notes, setNotes] = useState([]);
  const [activeTab, setActiveTab] = useState('shelf'); // 'shelf' | 'search' | 'metrics'
  const [shelfFilter, setShelfFilter] = useState('all'); // 'all' | 'want-to-read' | 'reading' | 'read'
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'register'
  const [authForm, setAuthForm] = useState({ email: '', password: '', name: '' });
  const [noteForm, setNoteForm] = useState({ shelfEntryId: '', content: '', pageNumber: '', type: 'reflection' });
  const [selectedBookForNote, setSelectedBookForNote] = useState(null);
  const [cpuStatus, setCpuStatus] = useState(null);

  useEffect(() => {
    if (token) {
      fetchUser();
      fetchShelf();
      fetchNotes();
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const res = await fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        setToken('');
        localStorage.removeItem('token');
      }
    } catch {
      // Offline / guest
    }
  };

  const fetchShelf = async () => {
    try {
      const res = await fetch('/api/shelf', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setShelves(data.entries || []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchNotes = async () => {
    try {
      const res = await fetch('/api/notes', { headers: { Authorization: `Bearer ${token}` } });
      if (res.ok) {
        const data = await res.json();
        setNotes(data.notes || []);
        if (data._cpuLoadBench) {
          setCpuStatus(data._cpuLoadBench);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setLoadingSearch(true);
    setActiveTab('search');
    try {
      const res = await fetch(`/api/proxy/search?q=${encodeURIComponent(searchQuery)}`);
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data.docs || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleAddToShelf = async (book, status = 'want-to-read') => {
    if (!token) {
      setShowAuthModal(true);
      return;
    }
    const bookId = book.key ? book.key.replace('/works/', '') : `book_${Date.now()}`;
    const coverUrl = book.cover_i ? `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg` : '';
    const author = Array.isArray(book.author_name) ? book.author_name.join(', ') : book.author_name || 'Unknown';

    try {
      const res = await fetch('/api/shelf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          bookId,
          title: book.title,
          author,
          coverUrl,
          status,
          progressPages: 0,
          totalPages: book.number_of_pages_median || 250,
        }),
      });
      if (res.ok) {
        fetchShelf();
        setActiveTab('shelf');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateProgress = async (entry, delta) => {
    const newProgress = Math.max(0, Math.min(entry.totalPages, entry.progressPages + delta));
    const newStatus = newProgress >= entry.totalPages ? 'read' : newProgress > 0 ? 'reading' : entry.status;
    try {
      await fetch('/api/shelf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...entry,
          progressPages: newProgress,
          status: newStatus,
        }),
      });
      fetchShelf();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteShelf = async (shelfEntryId) => {
    try {
      await fetch(`/api/shelf/${shelfEntryId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      fetchShelf();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteForm.content.trim()) return;
    try {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          shelfEntryId: selectedBookForNote?.shelfEntryId || 'general',
          type: noteForm.type,
          content: noteForm.content,
          pageNumber: Number(noteForm.pageNumber) || 0,
          work: 15000, // triggers CPU bench
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCpuStatus(data._cpuLoadBench);
        setNoteForm({ shelfEntryId: '', content: '', pageNumber: '', type: 'reflection' });
        setSelectedBookForNote(null);
        fetchNotes();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    const endpoint = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm),
      });
      if (res.ok) {
        const data = await res.json();
        setToken(data.token);
        localStorage.setItem('token', data.token);
        setUser(data.user);
        setShowAuthModal(false);
      } else {
        alert('Authentication failed');
      }
    } catch (err) {
      alert('Error during authentication: ' + err.message);
    }
  };

  const handleLogout = () => {
    setToken('');
    setUser(null);
    localStorage.removeItem('token');
    setShelves([]);
    setNotes([]);
  };

  const filteredShelves = shelves.filter((s) => (shelfFilter === 'all' ? true : s.status === shelfFilter));

  return (
    <div className="container">
      <header>
        <div className="logo">
          <BookOpen size={28} />
          <span>The Library Stuff</span>
          <span className="badge">k3s + AWS Free Tier</span>
        </div>
        <div>
          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                <UserCheck size={16} style={{ display: 'inline', marginRight: 4 }} />
                {user.email} (Goal: {user.readingGoal} books)
              </span>
              <button className="btn btn-secondary" onClick={handleLogout}>
                Logout
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" onClick={() => setShowAuthModal(true)}>
              Login / Register
            </button>
          )}
        </div>
      </header>

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="search-bar">
        <input
          type="text"
          className="input"
          placeholder="Search books by title, author, or ISBN via Open Library proxy..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={loadingSearch}>
          <Search size={18} />
          {loadingSearch ? 'Searching...' : 'Search'}
        </button>
      </form>

      {/* Tabs */}
      <div className="tabs">
        <div
          className={`tab-item ${activeTab === 'shelf' ? 'active' : ''}`}
          onClick={() => setActiveTab('shelf')}
        >
          My Bookshelf ({shelves.length})
        </div>
        <div
          className={`tab-item ${activeTab === 'search' ? 'active' : ''}`}
          onClick={() => setActiveTab('search')}
        >
          Search Results ({searchResults.length})
        </div>
        <div
          className={`tab-item ${activeTab === 'metrics' ? 'active' : ''}`}
          onClick={() => setActiveTab('metrics')}
        >
          <Cpu size={14} style={{ display: 'inline', marginRight: 4 }} />
          HPA & Architecture Observability
        </div>
      </div>

      {/* Main Tab Content */}
      {activeTab === 'shelf' && (
        <div>
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            {['all', 'reading', 'want-to-read', 'read'].map((f) => (
              <button
                key={f}
                className={`btn ${shelfFilter === f ? 'btn-primary' : 'btn-secondary'}`}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}
                onClick={() => setShelfFilter(f)}
              >
                {f.replace('-', ' ')}
              </button>
            ))}
          </div>

          {filteredShelves.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
              <Bookmark size={48} style={{ opacity: 0.3, marginBottom: '1rem' }} />
              <p>No books in this shelf yet. Search above to add your first reading project!</p>
            </div>
          ) : (
            <div className="grid">
              {filteredShelves.map((item) => {
                const itemNotes = notes.filter((n) => n.shelfEntryId === item.shelfEntryId);
                const progressPct =
                  item.totalPages > 0 ? Math.round((item.progressPages / item.totalPages) * 100) : 0;
                return (
                  <div key={item.shelfEntryId} className="card">
                    <div>
                      <div className="card-cover">
                        {item.coverUrl ? (
                          <img src={item.coverUrl} alt={item.title} />
                        ) : (
                          <BookOpen size={48} color="var(--border)" />
                        )}
                      </div>
                      <h4 style={{ marginBottom: '0.25rem' }}>{item.title}</h4>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{item.author}</p>

                      <div className="progress-bar">
                        <div className="progress-fill" style={{ width: `${progressPct}%` }}></div>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '0.75rem',
                          color: 'var(--text-muted)',
                        }}
                      >
                        <span>
                          {item.progressPages} / {item.totalPages} pages ({progressPct}%)
                        </span>
                        <span style={{ textTransform: 'capitalize' }}>{item.status}</span>
                      </div>

                      <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.75rem' }}>
                        <button
                          className="btn btn-secondary"
                          style={{ flex: 1, padding: '0.3rem' }}
                          onClick={() => handleUpdateProgress(item, -25)}
                        >
                          -25p
                        </button>
                        <button
                          className="btn btn-primary"
                          style={{ flex: 1, padding: '0.3rem' }}
                          onClick={() => handleUpdateProgress(item, 25)}
                        >
                          +25p
                        </button>
                      </div>

                      <div className="notes-section">
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: '0.5rem',
                          }}
                        >
                          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                            Notes ({itemNotes.length})
                          </span>
                          <button
                            className="btn btn-secondary"
                            style={{ fontSize: '0.7rem', padding: '0.2rem 0.4rem' }}
                            onClick={() => setSelectedBookForNote(item)}
                          >
                            <Plus size={12} /> Add
                          </button>
                        </div>
                        {itemNotes.slice(0, 2).map((n) => (
                          <div key={n.noteId} className="note-bubble">
                            <span style={{ fontWeight: 600 }}>p.{n.pageNumber}:</span> "{n.content}"
                          </div>
                        ))}
                      </div>
                    </div>

                    <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        className="btn btn-danger"
                        style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
                        onClick={() => handleDeleteShelf(item.shelfEntryId)}
                      >
                        <Trash2 size={12} /> Remove
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Search Tab */}
      {activeTab === 'search' && (
        <div className="grid">
          {searchResults.map((b) => (
            <div key={b.key} className="card">
              <div>
                <div className="card-cover">
                  {b.cover_i ? (
                    <img
                      src={`https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg`}
                      alt={b.title}
                    />
                  ) : (
                    <BookOpen size={48} color="var(--border)" />
                  )}
                </div>
                <h4>{b.title}</h4>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                  {Array.isArray(b.author_name) ? b.author_name.join(', ') : b.author_name || 'Unknown'}
                </p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Published: {b.first_publish_year || 'N/A'} • ~{b.number_of_pages_median || 200} pages
                </p>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <button
                  className="btn btn-secondary"
                  style={{ flex: 1, fontSize: '0.8rem' }}
                  onClick={() => handleAddToShelf(b, 'want-to-read')}
                >
                  Want to Read
                </button>
                <button
                  className="btn btn-primary"
                  style={{ flex: 1, fontSize: '0.8rem' }}
                  onClick={() => handleAddToShelf(b, 'reading')}
                >
                  Start Reading
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Metrics & Architecture Tab */}
      {activeTab === 'metrics' && (
        <div className="card" style={{ padding: '2rem' }}>
          <h3 style={{ marginBottom: '1rem', color: 'var(--accent-blue)' }}>
            HPA & Free-Tier Guardrail Instrumentation
          </h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
            The backend exposes Prometheus metrics at <code>/metrics</code> for pod CPU/memory utilization,
            request latency histograms, and Open Library proxy cache hits.
          </p>

          {cpuStatus && (
            <div
              style={{
                background: 'rgba(245, 158, 11, 0.1)',
                border: '1px solid var(--accent-amber)',
                padding: '1rem',
                borderRadius: '0.5rem',
                marginBottom: '1.5rem',
              }}
            >
              <strong>Latest Synthetic CPU Load Benchmark:</strong>
              <div>Iterations: {cpuStatus.iterations} PBKDF2 cycles</div>
              <div>Execution Latency: {cpuStatus.durationMs} ms</div>
            </div>
          )}

          <div className="grid">
            <div
              style={{
                background: 'var(--bg-primary)',
                padding: '1rem',
                borderRadius: '0.5rem',
                border: '1px solid var(--border)',
              }}
            >
              <h4>HPA Autoscaling Target</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Target: Average Pod CPU &gt; 70%
              </p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Scale boundaries: 2 to 6 replicas
              </p>
            </div>

            <div
              style={{
                background: 'var(--bg-primary)',
                padding: '1rem',
                borderRadius: '0.5rem',
                border: '1px solid var(--border)',
              }}
            >
              <h4>AWS Free Tier Guardrail</h4>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                DynamoDB: 5 RCU / 5 WCU (Always-Free limit: 25/25)
              </p>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                Alert Rule: Trigger if consumed capacity &gt; 80% ceiling
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Note Creation Modal */}
      {selectedBookForNote && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <h3>Add Takeaway / Note</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              {selectedBookForNote.title}
            </p>
            <form onSubmit={handleAddNote}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                  Type
                </label>
                <select
                  className="input"
                  value={noteForm.type}
                  onChange={(e) => setNoteForm({ ...noteForm, type: e.target.value })}
                >
                  <option value="reflection">Personal Reflection</option>
                  <option value="quote">Direct Quote</option>
                </select>
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                  Page Number
                </label>
                <input
                  type="number"
                  className="input"
                  value={noteForm.pageNumber}
                  onChange={(e) => setNoteForm({ ...noteForm, pageNumber: e.target.value })}
                  placeholder="e.g. 42"
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                  Content
                </label>
                <textarea
                  className="input"
                  rows={4}
                  value={noteForm.content}
                  onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                  placeholder="Write your reflection or quote here..."
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setSelectedBookForNote(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Note (HPA Benchmarked)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      {showAuthModal && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <h3>{authMode === 'login' ? 'Login' : 'Create Account'}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem' }}>
              Persist notes and shelves to backend storage (In-Memory or DynamoDB).
            </p>
            <form onSubmit={handleAuth}>
              {authMode === 'register' && (
                <div style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                    Name
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                    placeholder="Varsha Thakur"
                  />
                </div>
              )}
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                  Email
                </label>
                <input
                  type="email"
                  className="input"
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                  placeholder="reader@librarystuff.local"
                  required
                />
              </div>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.3rem' }}>
                  Password
                </label>
                <input
                  type="password"
                  className="input"
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                  placeholder="••••••••"
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAuthModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  {authMode === 'login' ? 'Sign In' : 'Register'}
                </button>
              </div>
            </form>
            <div style={{ marginTop: '1rem', textAlign: 'center', fontSize: '0.85rem' }}>
              {authMode === 'login' ? (
                <span>
                  Don't have an account?{' '}
                  <a
                    href="#register"
                    style={{ color: 'var(--accent-amber)' }}
                    onClick={() => setAuthMode('register')}
                  >
                    Register
                  </a>
                </span>
              ) : (
                <span>
                  Already have an account?{' '}
                  <a
                    href="#login"
                    style={{ color: 'var(--accent-amber)' }}
                    onClick={() => setAuthMode('login')}
                  >
                    Login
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

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { documentApi, DocumentItem } from "../api/documentApi";

type DocumentFilter = "all" | "owned" | "shared";
type DocumentSort = "updated-desc" | "updated-asc" | "title-asc";

export default function Dashboard() {
  const navigate = useNavigate();
  const [owned, setOwned] = useState<DocumentItem[]>([]);
  const [shared, setShared] = useState<DocumentItem[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<DocumentFilter>("all");
  const [sort, setSort] = useState<DocumentSort>("updated-desc");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [ownedDocs, sharedDocs] = await Promise.all([
        documentApi.owned(),
        documentApi.shared(),
      ]);
      setOwned(ownedDocs);
      setShared(sharedDocs);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not load documents");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    setCreating(true);
    setError("");
    try {
      const document = await documentApi.create("Untitled Document");
      navigate(`/document/${document.id}`);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not create document");
      setCreating(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm("Delete this document?")) return;
    try {
      await documentApi.remove(id);
      await load();
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not delete document");
    }
  };

  const matches = (document: DocumentItem) => {
    const query = search.trim().toLowerCase();
    return !query || document.title.toLowerCase().includes(query)
      || (document.ownerName || "").toLowerCase().includes(query);
  };
  const sorted = (documents: DocumentItem[]) => documents
    .filter(matches)
    .sort((a, b) => {
      if (sort === "title-asc") return a.title.localeCompare(b.title);
      const timeA = new Date(a.updatedAt).getTime();
      const timeB = new Date(b.updatedAt).getTime();
      return sort === "updated-asc" ? timeA - timeB : timeB - timeA;
    });

  return (
    <div className="dashboard-layout">
      <aside className="dashboard-sidebar" aria-label="Workspace navigation">
        <p className="sidebar-label">WORKSPACE</p>
        <button className={`sidebar-link ${filter === "all" ? "active" : ""}`} onClick={() => setFilter("all")}><span>▦</span> All documents</button>
        <button className={`sidebar-link ${filter === "owned" ? "active" : ""}`} onClick={() => setFilter("owned")}><span>▤</span> My documents <span className="sidebar-count">{owned.length}</span></button>
        <button className={`sidebar-link ${filter === "shared" ? "active" : ""}`} onClick={() => setFilter("shared")}><span>↗</span> Shared with me <span className="sidebar-count">{shared.length}</span></button>
        <div className="sidebar-tip">
          <span className="tip-mark">✦</span>
          <strong>A little progress adds up.</strong>
          <p>Capture your ideas and keep your work moving.</p>
          <button className="sidebar-create" onClick={create} disabled={creating}>
            {creating ? "Creating…" : "＋ New document"}
          </button>
        </div>
      </aside>

      <div className="dashboard-main">
        <header className="dashboard-hero">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h1>Good work starts here.</h1>
            <p className="hero-subtitle">A calm space for all the things you’re creating.</p>
          </div>
          <button onClick={create} disabled={creating}>
            {creating ? "Creating…" : "＋ Create a document"}
          </button>
        </header>
        {error && <div className="error" role="alert">{error}</div>}

        <div className="dashboard-stats" aria-label="Document summary">
          <div className="stat-card"><span className="stat-icon owned-icon">▤</span><div><strong>{owned.length}</strong><span>Your documents</span></div></div>
          <div className="stat-card"><span className="stat-icon shared-icon">↗</span><div><strong>{shared.length}</strong><span>Shared with you</span></div></div>
          <div className="stat-card"><span className="stat-icon total-icon">✦</span><div><strong>{owned.length + shared.length}</strong><span>Total documents</span></div></div>
        </div>

        <div className="document-controls">
          <input
            className="search"
            placeholder="Search by title or owner..."
            aria-label="Search documents by title or owner"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <label className="sort-control">
            <span>Sort by</span>
            <select
              aria-label="Sort documents"
              value={sort}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (value === "updated-desc" || value === "updated-asc" || value === "title-asc") {
                  setSort(value);
                }
              }}
            >
              <option value="updated-desc">Recently updated</option>
              <option value="updated-asc">Least recent</option>
              <option value="title-asc">Title A–Z</option>
            </select>
          </label>
        </div>

        {filter !== "shared" && <section id="my-documents" className="document-section">
          <div className="section-heading">
            <div><h2>My documents</h2><p>Documents you own and manage</p></div>
            <span className="section-count">{owned.length}</span>
          </div>
          {loading ? <p className="loading-state">Gathering your documents…</p> : (
            <div className="card-grid">
              {sorted(owned).map((document) => (
                <article className="card" key={document.id}>
                  <span className="document-mark">DOC</span>
                  <h3>{document.title}</h3>
                  <p>Updated {new Date(document.updatedAt).toLocaleString()}</p>
                  <div className="actions">
                    <Link to={`/document/${document.id}`}>Open document →</Link>
                    <button className="danger" onClick={() => remove(document.id)} aria-label={`Delete ${document.title}`}>Delete</button>
                  </div>
                </article>
              ))}
              {owned.length === 0 && (
                <div className="empty-state">
                  <span className="empty-mark">✎</span>
                  <strong>Your first idea starts here</strong>
                  <p>Create a document to collect thoughts, plans, or notes.</p>
                  <button onClick={create} disabled={creating}>Create your first document</button>
                </div>
              )}
              {owned.length > 0 && sorted(owned).length === 0 && <p className="muted">No owned documents match your search.</p>}
            </div>
          )}
        </section>}

        {filter !== "owned" && <section id="shared-documents" className="document-section">
          <div className="section-heading">
            <div><h2>Shared with me</h2><p>Work your collaborators have shared</p></div>
            <span className="section-count">{shared.length}</span>
          </div>
          {loading ? <p className="loading-state">Loading shared documents…</p> : (
            <div className="card-grid">
              {sorted(shared).map((document) => (
                <article className="card" key={document.id}>
                  <span className="document-mark shared-mark">SHARED</span>
                  <h3>{document.title}</h3>
                  <p>Shared document</p>
                  <div className="actions"><Link to={`/document/${document.id}`}>Open document →</Link></div>
                </article>
              ))}
              {shared.length === 0 && <p className="muted">Shared documents will appear here when someone invites you.</p>}
              {shared.length > 0 && sorted(shared).length === 0 && <p className="muted">No shared documents match your search.</p>}
            </div>
          )}
        </section>}
      </div>
    </div>
  );
}

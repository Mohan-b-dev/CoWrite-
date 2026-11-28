import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { documentApi, DocumentItem } from "../api/documentApi";

export default function Dashboard() {
  const navigate = useNavigate();
  const [owned, setOwned] = useState<DocumentItem[]>([]);
  const [shared, setShared] = useState<DocumentItem[]>([]);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const [ownedDocs, sharedDocs] = await Promise.all([
        documentApi.owned(),
        documentApi.shared(),
      ]);
      setOwned(ownedDocs);
      setShared(sharedDocs);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not load documents");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const create = async () => {
    try {
      const document = await documentApi.create("Untitled Document");
      navigate(`/document/${document.id}`);
    } catch (ex) {
      setError(ex instanceof Error ? ex.message : "Could not create document");
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm("Delete this document?")) return;
    await documentApi.remove(id);
    load();
  };

  const matches = (document: DocumentItem) =>
    document.title.toLowerCase().includes(search.toLowerCase());

  return (
    <div className="page">
      <div className="page-header">
        <h1>My Documents</h1>
        <button onClick={create}>Create new</button>
      </div>
      {error && <div className="error">{error}</div>}
      <input
        className="search"
        placeholder="Search documents..."
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      <section>
        <h2>Owned</h2>
        <div className="card-grid">
          {owned.filter(matches).map((document) => (
            <article className="card" key={document.id}>
              <h3>{document.title}</h3>
              <p>Updated {new Date(document.updatedAt).toLocaleString()}</p>
              <div className="actions">
                <Link to={`/document/${document.id}`}>Open</Link>
                <button className="danger" onClick={() => remove(document.id)}>Delete</button>
              </div>
            </article>
          ))}
          {owned.length === 0 && <p className="muted">No documents yet.</p>}
        </div>
      </section>

      <section>
        <h2>Shared with me</h2>
        <div className="card-grid">
          {shared.filter(matches).map((document) => (
            <article className="card" key={document.id}>
              <h3>{document.title}</h3>
              <p>Owner ID: {document.ownerId}</p>
              <Link to={`/document/${document.id}`}>Open</Link>
            </article>
          ))}
          {shared.length === 0 && <p className="muted">No shared documents.</p>}
        </div>
      </section>
    </div>
  );
}

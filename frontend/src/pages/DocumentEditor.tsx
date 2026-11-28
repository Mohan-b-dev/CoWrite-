import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { documentApi } from "../api/documentApi";

export default function DocumentEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState("Untitled Document");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("");
  const [shareEmail, setShareEmail] = useState("");
  const documentId = Number(id);
  const timer = useRef<number>();

  useEffect(() => {
    if (!Number.isFinite(documentId)) return;
    documentApi.get(documentId)
      .then((document) => {
        setTitle(document.title);
        setContent(document.content || "");
      })
      .catch((error) => setStatus(error.message));
  }, [documentId]);

  const save = async (nextTitle = title, nextContent = content) => {
    if (!Number.isFinite(documentId)) return;
    setStatus("Saving...");
    try {
      const document = await documentApi.update(documentId, nextTitle, nextContent);
      setStatus(`Saved (version ${document.version})`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Save failed");
    }
  };

  const changeContent = (value: string) => {
    setContent(value);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save(title, value), 700);
  };

  const share = async () => {
    if (!shareEmail) return;
    try {
      await documentApi.share(documentId, shareEmail);
      setStatus("Document shared");
      setShareEmail("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not share");
    }
  };

  return (
    <div className="editor-page">
      <div className="editor-toolbar">
        <button className="secondary" onClick={() => navigate("/")}>Back</button>
        <input
          className="title-input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => save(title, content)}
        />
        <button onClick={() => save(title, content)}>Save</button>
      </div>
      <div className="share-row">
        <input
          placeholder="Collaborator email"
          value={shareEmail}
          onChange={(event) => setShareEmail(event.target.value)}
        />
        <button className="secondary" onClick={share}>Share</button>
        <span className="status">{status}</span>
      </div>
      <textarea
        className="editor"
        value={content}
        onChange={(event) => changeContent(event.target.value)}
        placeholder="Start writing..."
      />
    </div>
  );
}

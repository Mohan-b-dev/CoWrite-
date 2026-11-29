import { useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Collaboration from "@tiptap/extension-collaboration";
import * as Y from "yjs";
import { useNavigate, useParams } from "react-router-dom";
import { ApiError, Collaborator, documentApi } from "../api/documentApi";
import { connectDocumentSync } from "../collaboration/documentSync";

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function toEditorHtml(content: string) {
  if (/<[a-z][\s\S]*>/i.test(content)) return content;
  return content.split(/\r?\n/).map((line) => `<p>${escapeHtml(line)}</p>`).join("");
}

function getCurrentUserId() {
  try {
    const user: unknown = JSON.parse(localStorage.getItem("user") || "null");
    if (typeof user === "object" && user !== null && "id" in user && typeof user.id === "number") {
      return user.id;
    }
  } catch {
    return null;
  }
  return null;
}

export default function DocumentEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState("Untitled Document");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("");
  const [liveStatus, setLiveStatus] = useState("Connecting…");
  const [loadedDocumentId, setLoadedDocumentId] = useState<number | null>(null);
  const [syncReady, setSyncReady] = useState(false);
  const [shareEmail, setShareEmail] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [isOwner, setIsOwner] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareError, setShareError] = useState("");
  const documentId = Number(id);
  const ydoc = useMemo(() => new Y.Doc(), [documentId]);
  const timer = useRef<number | null>(null);
  const saveRef = useRef<(nextTitle: string, nextContent: string, revision: number) => Promise<void>>(async () => {});
  const titleRef = useRef(title);
  const contentRef = useRef(content);
  const versionRef = useRef<number | null>(null);
  const editRevisionRef = useRef(0);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ undoRedo: false }),
      Placeholder.configure({ placeholder: "Start writing your next big idea…" }),
      Collaboration.configure({ document: ydoc }),
    ],
    content: "",
    editable: false,
    immediatelyRender: false,
    editorProps: { attributes: { class: "ProseMirror" } },
    onUpdate: ({ editor: currentEditor }) => {
      const nextContent = currentEditor.getHTML();
      setContent(nextContent);
      contentRef.current = nextContent;
      dirtyRef.current = true;
      const revision = ++editRevisionRef.current;
      setStatus("Unsaved changes");
      window.clearTimeout(timer.current ?? undefined);
      timer.current = window.setTimeout(() => {
        void saveRef.current(titleRef.current, nextContent, revision);
      }, 800);
    },
  }, [ydoc]);

  useEffect(() => {
    if (!Number.isFinite(documentId) || !editor) return;
    setLoadedDocumentId(null);
    setSyncReady(false);
    documentApi.get(documentId)
      .then((document) => {
        setTitle(document.title);
        setIsOwner(document.ownerId === getCurrentUserId());
        titleRef.current = document.title;
        setContent("");
        contentRef.current = "";
        versionRef.current = document.version;
        dirtyRef.current = false;
        return documentApi.collaborators(documentId);
      })
      .then((entries) => {
        setCollaborators(entries);
        setLoadedDocumentId(documentId);
      })
      .catch((error) => setStatus(error instanceof Error ? error.message : "Could not load document"));
  }, [documentId, editor]);

  useEffect(() => {
    if (loadedDocumentId !== documentId || !editor) return;
    const token = localStorage.getItem("token");
    if (!token) {
      setLiveStatus("Offline · sign in to sync");
      return;
    }

    editor.setEditable(false);
    const metadata = ydoc.getMap<unknown>("metadata");
    const sync = connectDocumentSync(ydoc, documentId, token, {
      onBootstrap: (initialTitle, initialContent) => {
        if (!metadata.has("title")) metadata.set("title", initialTitle);
        editor.commands.setContent(toEditorHtml(initialContent || ""));
      },
      onReady: () => {
        editor.setEditable(true);
        setSyncReady(true);
        setLiveStatus("Live sync on");
      },
      onStatus: (nextStatus) => {
        if (nextStatus !== "Live sync on") {
          editor.setEditable(false);
          setSyncReady(false);
        }
        setLiveStatus(nextStatus);
      },
    });

    return () => {
      sync();
      editor.setEditable(false);
    };
  }, [documentId, editor, loadedDocumentId, ydoc]);

  useEffect(() => {
    const metadata = ydoc.getMap<unknown>("metadata");
    const applyRemoteTitle = () => {
      const remoteTitle = metadata.get("title");
      if (typeof remoteTitle !== "string" || remoteTitle === titleRef.current) return;
      titleRef.current = remoteTitle;
      setTitle(remoteTitle);
      dirtyRef.current = true;
      const revision = ++editRevisionRef.current;
      setStatus("Title updated by a collaborator");
      window.clearTimeout(timer.current ?? undefined);
      timer.current = window.setTimeout(() => {
        void saveRef.current(remoteTitle, contentRef.current, revision);
      }, 800);
    };
    metadata.observe(applyRemoteTitle);
    applyRemoteTitle();
    return () => metadata.unobserve(applyRemoteTitle);
  }, [ydoc]);

  useEffect(() => () => ydoc.destroy(), [ydoc]);

  const save = async (nextTitle: string, nextContent: string, revision: number) => {
    if (!Number.isFinite(documentId)) return;
    if (versionRef.current === null) {
      setStatus("Document is still loading");
      return;
    }
    if (savingRef.current) {
      window.clearTimeout(timer.current ?? undefined);
      timer.current = window.setTimeout(() => {
        void saveRef.current(titleRef.current, contentRef.current, editRevisionRef.current);
      }, 100);
      return;
    }
    savingRef.current = true;
    setStatus("Saving…");
    try {
      const document = await documentApi.update(documentId, nextTitle, nextContent, versionRef.current);
      versionRef.current = Math.max(versionRef.current, document.version);
      if (revision === editRevisionRef.current) {
        dirtyRef.current = false;
        setStatus(`All changes saved · v${document.version}`);
      } else {
        window.clearTimeout(timer.current ?? undefined);
        timer.current = window.setTimeout(() => {
          void saveRef.current(titleRef.current, contentRef.current, editRevisionRef.current);
        }, 50);
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        setStatus("Saving the latest merged changes…");
        try {
          const latest = await documentApi.get(documentId);
          versionRef.current = Math.max(versionRef.current ?? latest.version, latest.version);
          window.clearTimeout(timer.current ?? undefined);
          timer.current = window.setTimeout(() => {
            void saveRef.current(titleRef.current, contentRef.current, editRevisionRef.current);
          }, 100);
        } catch (syncError) {
          setLiveStatus("Offline · retrying");
          setStatus(syncError instanceof Error ? syncError.message : "Could not sync changes");
        }
      } else {
        setStatus(error instanceof Error ? error.message : "Save failed");
      }
    } finally {
      savingRef.current = false;
    }
  };
  saveRef.current = save;

  useEffect(() => () => window.clearTimeout(timer.current ?? undefined), [documentId]);

  const saveDocument = () => {
    window.clearTimeout(timer.current ?? undefined);
    return save(titleRef.current, contentRef.current, editRevisionRef.current);
  };

  const share = async () => {
    if (!shareEmail.trim()) return;
    setShareBusy(true);
    setShareError("");
    try {
      await documentApi.share(documentId, shareEmail.trim());
      setCollaborators(await documentApi.collaborators(documentId));
      setStatus("Document shared");
      setShareEmail("");
    } catch (error) {
      setShareError(error instanceof Error ? error.message : "Could not share");
    } finally {
      setShareBusy(false);
    }
  };

  const removeCollaborator = async (collaborator: Collaborator) => {
    setShareBusy(true);
    setShareError("");
    try {
      await documentApi.removeCollaborator(documentId, collaborator.id);
      setCollaborators((current) => current.filter((entry) => entry.id !== collaborator.id));
    } catch (error) {
      setShareError(error instanceof Error ? error.message : "Could not remove collaborator");
    } finally {
      setShareBusy(false);
    }
  };

  const format = (label: string, active: boolean, action: () => void) => (
    <button
      key={label}
      type="button"
      className={`format-button ${active ? "is-active" : ""}`}
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={action}
    >
      {label}
    </button>
  );

  return (
    <div className="editor-page">
      <div className="editor-toolbar">
        <button className="secondary" onClick={() => navigate("/")}>← Back</button>
        <input
          className="title-input"
          value={title}
          aria-label="Document title"
          disabled={!syncReady}
          onChange={(event) => {
            const nextTitle = event.target.value;
            setTitle(nextTitle);
            titleRef.current = nextTitle;
            ydoc.getMap("metadata").set("title", nextTitle);
            dirtyRef.current = true;
            const revision = ++editRevisionRef.current;
            setStatus("Unsaved changes");
            window.clearTimeout(timer.current ?? undefined);
            timer.current = window.setTimeout(() => {
              void saveRef.current(nextTitle, contentRef.current, revision);
            }, 800);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
        />
        <button onClick={() => void saveDocument()} disabled={!syncReady}>Save</button>
      </div>
      <div className="editor-subbar">
        <div className="collaborator-stack" aria-label={`${collaborators.length} collaborators`}>
          {collaborators.slice(0, 3).map((collaborator) => (
            <span className="collaborator-avatar" title={collaborator.name} key={collaborator.id}>
              {collaborator.name.trim().charAt(0).toUpperCase()}
            </span>
          ))}
          {collaborators.length > 3 && <span className="collaborator-overflow">+{collaborators.length - 3}</span>}
          {collaborators.length === 0 && <span className="status">Only you can see this document</span>}
        </div>
        <div className="editor-subbar-actions">
          <span className={`live-status ${liveStatus.startsWith("Offline") ? "is-offline" : ""}`}>
            <span className="live-dot" />{liveStatus}
          </span>
          <span className="status" role="status">{status}</span>
          {isOwner && (
            <button className="secondary" onClick={() => setShareOpen(true)}>Share</button>
          )}
        </div>
      </div>
      <div className="editor-workspace">
        <div className="format-toolbar" role="toolbar" aria-label="Text formatting">
          {format("Bold", editor?.isActive("bold") ?? false, () => editor?.chain().focus().toggleBold().run())}
          {format("Italic", editor?.isActive("italic") ?? false, () => editor?.chain().focus().toggleItalic().run())}
          {format("H2", editor?.isActive("heading", { level: 2 }) ?? false, () => editor?.chain().focus().toggleHeading({ level: 2 }).run())}
          {format("H3", editor?.isActive("heading", { level: 3 }) ?? false, () => editor?.chain().focus().toggleHeading({ level: 3 }).run())}
          <span className="toolbar-divider" aria-hidden="true" />
          {format("Bullets", editor?.isActive("bulletList") ?? false, () => editor?.chain().focus().toggleBulletList().run())}
          {format("Numbered", editor?.isActive("orderedList") ?? false, () => editor?.chain().focus().toggleOrderedList().run())}
          {format("Quote", editor?.isActive("blockquote") ?? false, () => editor?.chain().focus().toggleBlockquote().run())}
          {format("Code", editor?.isActive("codeBlock") ?? false, () => editor?.chain().focus().toggleCodeBlock().run())}
        </div>
        <EditorContent editor={editor} className="rich-editor" />
        <div className="editor-footer">
          <span>Rich text document</span>
          <span>{content.replace(/<[^>]*>/g, "").trim().split(/\s+/).filter(Boolean).length} words</span>
        </div>
      </div>
      {shareOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setShareOpen(false);
        }}>
          <section className="share-modal" role="dialog" aria-modal="true" aria-labelledby="share-title">
            <div className="modal-heading">
              <div><p className="eyebrow">COLLABORATION</p><h2 id="share-title">Share this document</h2></div>
              <button className="icon-button" aria-label="Close sharing dialog" onClick={() => setShareOpen(false)}>×</button>
            </div>
            <form className="invite-form" onSubmit={(event) => { event.preventDefault(); void share(); }}>
              <label htmlFor="collaborator-email">Invite someone by email</label>
              <div className="invite-controls">
                <input
                  id="collaborator-email"
                  placeholder="name@example.com"
                  type="email"
                  value={shareEmail}
                  onChange={(event) => setShareEmail(event.target.value)}
                  required
                />
                <button type="submit" disabled={shareBusy}>{shareBusy ? "Inviting…" : "Invite"}</button>
              </div>
            </form>
            {shareError && <p className="error" role="alert">{shareError}</p>}
            <div className="collaborator-list">
              <h3>People with access <span>{collaborators.length + 1}</span></h3>
              <div className="collaborator-row">
                <span className="collaborator-avatar owner-avatar">{title.trim().charAt(0).toUpperCase() || "Y"}</span>
                <div className="collaborator-info"><strong>You</strong><span>Owner</span></div>
                <span className="access-label">Owner</span>
              </div>
              {collaborators.map((collaborator) => (
                <div className="collaborator-row" key={collaborator.id}>
                  <span className="collaborator-avatar">{collaborator.name.trim().charAt(0).toUpperCase() || "?"}</span>
                  <div className="collaborator-info"><strong>{collaborator.name}</strong><span>{collaborator.email}</span></div>
                  {isOwner && (
                    <button className="remove-access" onClick={() => void removeCollaborator(collaborator)} disabled={shareBusy}>
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            <p className="sharing-note">Collaborators can open and edit this document.</p>
          </section>
        </div>
      )}
    </div>
  );
}

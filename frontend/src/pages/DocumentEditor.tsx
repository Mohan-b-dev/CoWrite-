import { useEffect, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import { useNavigate, useParams } from "react-router-dom";
import { documentApi } from "../api/documentApi";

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

export default function DocumentEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState("Untitled Document");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("");
  const [shareEmail, setShareEmail] = useState("");
  const documentId = Number(id);
  const timer = useRef<number | null>(null);
  const saveRef = useRef<(nextTitle: string, nextContent: string) => Promise<void>>(async () => {});
  const titleRef = useRef(title);

  const editor = useEditor({
    extensions: [
      StarterKit,
      Placeholder.configure({ placeholder: "Start writing your next big idea…" }),
    ],
    content: "",
    immediatelyRender: false,
    editorProps: { attributes: { class: "ProseMirror" } },
    onUpdate: ({ editor: currentEditor }) => {
      const nextContent = currentEditor.getHTML();
      setContent(nextContent);
      setStatus("Unsaved changes");
      window.clearTimeout(timer.current ?? undefined);
      timer.current = window.setTimeout(() => {
        void saveRef.current(titleRef.current, nextContent);
      }, 800);
    },
  });

  useEffect(() => {
    if (!Number.isFinite(documentId) || !editor) return;
    documentApi.get(documentId)
      .then((document) => {
        setTitle(document.title);
        titleRef.current = document.title;
        const html = toEditorHtml(document.content || "");
        setContent(html);
        editor.commands.setContent(html, { emitUpdate: false });
      })
      .catch((error) => setStatus(error instanceof Error ? error.message : "Could not load document"));
  }, [documentId, editor]);

  const save = async (nextTitle: string, nextContent: string) => {
    if (!Number.isFinite(documentId)) return;
    setStatus("Saving…");
    try {
      const document = await documentApi.update(documentId, nextTitle, nextContent);
      setStatus(`All changes saved · v${document.version}`);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Save failed");
    }
  };
  saveRef.current = save;

  useEffect(() => () => window.clearTimeout(timer.current ?? undefined), []);

  const saveDocument = () => save(title, editor?.getHTML() ?? content);

  const share = async () => {
    if (!shareEmail.trim()) return;
    try {
      await documentApi.share(documentId, shareEmail.trim());
      setStatus("Document shared");
      setShareEmail("");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not share");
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
          onChange={(event) => {
            setTitle(event.target.value);
            titleRef.current = event.target.value;
          }}
          onBlur={() => void saveDocument()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
        />
        <button onClick={() => void saveDocument()}>Save</button>
      </div>
      <div className="share-row">
        <input
          placeholder="Collaborator email"
          aria-label="Collaborator email"
          type="email"
          value={shareEmail}
          onChange={(event) => setShareEmail(event.target.value)}
        />
        <button className="secondary" onClick={() => void share()}>Share</button>
        <span className="status" role="status">{status}</span>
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
    </div>
  );
}

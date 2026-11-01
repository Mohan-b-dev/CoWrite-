import React, { useState, useEffect } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Editor, useTipTap } from "@taptap/editor";
import { Heading, Strikethrough, BulletList, OrderedList, CheckList, BlockQuote, CodeBlock } from "@taptap/editor/starter-extensions";
import { useRef } from "react";
import { Button } from "@radix-ui/react-icons";

// Import Tailwind CSS components
import "tailwindcss";

interface ToolbarButton {
  icon: string;
  active: boolean;
  onClick: () => void;
}

const DocumentEditor = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [documentId, setDocumentId] = useState(location.state?.documentId || (id ? parseInt(id as string) : 1));
  const [content, setContent] = useState(""); // Content from API
  const [title, setTitle] = useState("Untitled Document");
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(""); // "saved", "auto-saved", etc.
  const [collaborators, setCollaborators] = useState([]);
  const [activeUsers, setActiveUsers] = useState([]);
  const [cursorPositions, setCursorPositions] = useState({});
  const editorRef = useRef<any>(null);

  // Initialize editor content from API or default
  useEffect(() => {
    // In production, fetch document content from API
    // For now, use default content
    setContent("# Welcome to Your Collaborative Document\n\nStart editing...");
    setTitle("New Document");
  }, [documentId]);

  // Sync content from TipTap editor
  const { editor } = useTipTap(editorRef, {
    initialContent: content,
    onContentChanged: (newContent: string) => {
      setContent(newContent);
      // Debounced save logic
      if (!isSaving) {
        saveDocument();
      }
    },
  });

  // Save document to backend
  const saveDocument = async () => {
    setIsSaving(true);
    setSaveStatus("saving...");
    
    try {
      const response = await fetch(`/api/documents/${documentId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({
          title,
          content: editor.getContent(),
        }),
      });
      
      if (response.ok) {
        setSaveStatus("auto-saved");
        // Here we would also track version, last modified, etc.
      } else {
        setSaveStatus("error");
      }
    } catch (error) {
      setSaveStatus("error");
    } finally {
      setIsSaving(false);
      // Reset save status after 2 seconds
      setTimeout(() => setSaveStatus(""), 2000);
    }
  };

  // Update cursor position for collaboration
  useEffect(() => {
    if (!editorRef.current) return;
    
    const handleSelectionChange = () => {
      const selection = editorRef.current.state.selection;
      const userId = localStorage.getItem("userId") || "current-user";
      setCursorPositions(prev => ({
        ...prev,
        [userId]: {
          from: selection.from,
          to: selection.to,
        },
      }));
    };
    
    editorRef.current.on("selection", handleSelectionChange);
    return () => {
      editorRef.current.off("selection", handleSelectionChange);
    };
  }, []);

  // Render the editor
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500">
              {saveStatus || "Ready"}
            </span>
            <Button 
              onClick={saveDocument} 
              className="px-3 py-1 text-sm text-blue-600 hover:text-blue-800"
            >
              Save
            </Button>
          </div>
        </div>
      </div>

      <div className="p-4 flex-1">
        <Editor 
          ref={editorRef}
          extensions={[Heading, Strikethrough, BulletList, OrderedList, CheckList, BlockQuote, CodeBlock]}
          style={{
            height: "calc(100vh - 200px)",
            minHeight: "400px",
          }}
          onCreate={({ editor, setEditor }) => {
            setEditor(editor);
          }}
        />
      </div>

      {/* Collaboration sidebar */}
      <div className="border-t border-gray-200 p-4">
        <h3 className="text-sm font-medium text-gray-500 mb-2">Collaborators</h3>
        <div className="space-y-1">
          {activeUsers.map((user) => (
            <div key={user.id} className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-green-500" />
              <span className="text-sm text-gray-700">{user.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DocumentEditor;
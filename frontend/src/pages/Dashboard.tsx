import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

const Dashboard = () => {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState("grid");

  const [recentDocuments, setRecentDocuments] = useState([
    { id: 1, title: "Project Proposal", lastModified: "2 hours ago", owner: "John Doe" },
    { id: 2, title: "Meeting Notes", lastModified: "Yesterday", owner: "Jane Smith" },
    { id: 3, title: "Design System", lastModified: "3 days ago", owner: "Team Lead" },
  ]);

  const [myDocuments, setMyDocuments] = useState([
    { id: 1, title: "Project Proposal", lastModified: "2 hours ago", owner: "John Doe" },
    { id: 4, title: "Design Review", lastModified: "1 day ago", owner: "John Doe" },
  ]);

  const [sharedWithMe, setSharedWithMe] = useState([
    { id: 2, title: "Meeting Notes", lastModified: "Yesterday", owner: "Jane Smith", permission: "editor" },
    { id: 5, title: "Q4 Plan", lastModified: "2 days ago", owner: "Manager", permission: "viewer" },
  ]);

  const handleCreateNew = () => {
    navigate("/document/new");
  };

  const handleShare = (docId) => {
    navigate(`/document/${docId}/share`);
  };

  const handleRename = (docId) => {
    navigate(`/document/${docId}/rename`);
  };

  const handleDelete = (docId) => {
    if (window.confirm("Are you sure you want to delete this document?")) {
      console.log("Delete document", docId);
    }
  };

  return (
    <div className="p-4">
      <div className="mb-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">My Documents</h2>
        <div className="flex items-center gap-2">
          <Link to="/document/new" className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700">
            Create New
          </Link>
          <select
            onChange={(e) => setViewMode(e.target.value)}
            className="rounded border p-2"
          >
            <option value="grid">Grid View</option>
            <option value="list">List View</option>
          </select>
        </div>
      </div>

      <div className="mb-4">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Shared with Me</h2>
        <SearchBar onSearch={handleSearch} />
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {sharedWithMe
            .filter(doc => 
              doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
              doc.owner.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((doc) => (
              <div
                key={doc.id}
                className={`p-4 rounded-lg border ${viewMode === "grid" ? "bg-white shadow-sm" : "bg-gray-50"} ${viewMode === "list" ? "hover:transition-colors hover:bg-gray-100" : ""}`}
              >
                <h3 className="font-medium text-gray-900 truncate">{doc.title}</h3>
                <p className="text-sm text-gray-500 line-clamp-2">{doc.lastModified}</p>
                <p className="text-xs text-gray-400">Owner: {doc.owner}</p>
                <div className="mt-2 flex gap-2">
                  <Link 
                    to={`/document/${doc.id}`} 
                    className="text-blue-600 text-sm hover:underline"
                  >
                    Open
                  </Link>
                  <button className="text-red-500 text-sm hover:underline">
                    Remove
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>

      <div className="mt-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Recent Documents</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {viewMode === "grid" ? myDocuments : sharedWithMe
            .filter(doc => 
              doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
              doc.owner.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .map((doc) => (
              <div
                key={doc.id}
                className={`p-4 rounded-lg border ${viewMode === "grid" ? "bg-white shadow-sm" : "bg-gray-50"} ${viewMode === "list" ? "hover:transition-colors hover:bg-gray-100" : ""}`}
              >
                <h3 className="font-medium text-gray-900 truncate">{doc.title}</h3>
                <p className="text-sm text-gray-500 line-clamp-2">{doc.lastModified}</p>
                <p className="text-xs text-gray-400">Owner: {doc.owner}</p>
                <div className="mt-2 flex justify-between">
                  <Link 
                    to={`/document/${doc.id}`} 
                    className="text-blue-600 text-sm hover:underline"
                  >
                    Open
                  </Link>
                  <button 
                    onClick={() => handleDelete(doc.id)}
                    className="text-red-500 text-sm hover:underline"
                  >
                    Delete
                  </button>
                  <button 
                    onClick={() => handleRename(doc.id)}
                    className="text-orange-500 text-sm hover:underline"
                  >
                    Rename
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
};

const SearchBar = ({ onSearch }) => {
  return (
    <div className="relative w-full mb-4">
      <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
      </svg>
      <input
        type="text"
        placeholder="Search documents..."
        onChange={onSearch}
        className="w-full pl-7 pr-3 py-2 rounded border outline-none focus:ring-2 focus:ring-blue-500"
        autoComplete="off"
      />
    </div>
  );
};

export default Dashboard;
import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import DocumentEditor from "./pages/DocumentEditor";
import Login from "./pages/Login";
import Register from "./pages/Register";

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <nav className="bg-white shadow-sm border-b border-gray-200">
          <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-500 flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-7 7v-5a2 2 0 00-2-2H5a2 2 0 00-2 2v5m7-7h5a2 2 0 002-2v-5a2 2 0 00-2-2H5a2 2 0 00-2 2v5m7-7H5"/>
                </svg>
              </div>
              <h1 className="text-xl font-bold text-gray-900">Docs Clone</h1>
            </div>
            <div className="hidden sm:flex items-center gap-2">
              <a href="#!" className="text-gray-500 hover:text-gray-900">Docs</a>
              <a href="#!" className="text-gray-500 hover:text-gray-900">Features</a>
              <a href="#!" className="text-gray-500 hover:text-gray-900">Pricing</a>
            </div>
          </div>
        </nav>

        <main className="min-h-screen">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/document/:id" element={<DocumentEditor />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
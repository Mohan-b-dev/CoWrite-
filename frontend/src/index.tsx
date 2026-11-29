import React, { lazy, Suspense, useEffect, useState } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import "./index.css";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";

const DocumentEditor = lazy(() => import("./pages/DocumentEditor"));

const token = () => localStorage.getItem("token");

function Protected({ children }: { children: React.ReactNode }) {
  return token() ? <>{children}</> : <Navigate to="/login" replace />;
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(Boolean(token()));
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const savedTheme = localStorage.getItem("cowrite-theme");
    if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("cowrite-theme", theme);
  }, [theme]);

  return (
    <BrowserRouter>
      <nav className="topbar">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>CoWrite</span>
        </Link>
        {isAuthenticated && (
          <div className="topbar-actions">
            <span className="topbar-caption">Your workspace</span>
            <button
              className="secondary theme-toggle"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              aria-pressed={theme === "dark"}
              onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
            >
              {theme === "dark" ? "☀ Light" : "◐ Dark"}
            </button>
            <button
              className="secondary"
              onClick={() => {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                setIsAuthenticated(false);
                window.location.href = "/login";
              }}
            >
              Log out
            </button>
          </div>
        )}
      </nav>
      <main className="app-main">
        <Routes>
          <Route path="/login" element={<Login onAuthenticated={() => setIsAuthenticated(true)} />} />
          <Route path="/register" element={<Register onAuthenticated={() => setIsAuthenticated(true)} />} />
          <Route path="/" element={<Protected><Dashboard /></Protected>} />
          <Route
            path="/document/:id"
            element={
              <Protected>
                <Suspense fallback={<div className="route-loading" role="status">Opening your document…</div>}>
                  <DocumentEditor />
                </Suspense>
              </Protected>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

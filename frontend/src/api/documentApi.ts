export type DocumentItem = {
  id: number;
  title: string;
  content: string;
  version: number;
  createdAt: string;
  updatedAt: string;
  ownerId: number;
  ownerName: string;
};

export type Collaborator = {
  id: number;
  name: string;
  email: string;
  profileImage: string | null;
};

const API = "/api";

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

async function request(path: string, options: RequestInit = {}) {
  const token = localStorage.getItem("token");
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  if (response.status === 401) {
    localStorage.removeItem("token");
    window.location.href = "/login";
  }
  if (!response.ok) {
    let message = "Request failed";
    try {
      const body = await response.json();
      message = body.message || message;
    } catch {}
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return null;
  return response.json();
}

export const authApi = {
  login: (email: string, password: string) =>
    request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),
  register: (name: string, email: string, password: string) =>
    request("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) }),
  me: () => request("/auth/me"),
};

export const documentApi = {
  owned: (): Promise<DocumentItem[]> => request("/documents"),
  shared: (): Promise<DocumentItem[]> => request("/documents/shared"),
  create: (title: string, content = "") =>
    request("/documents", { method: "POST", body: JSON.stringify({ title, content }) }),
  get: (id: number): Promise<DocumentItem> => request(`/documents/${id}`),
  update: (id: number, title: string, content: string, version: number) =>
    request(`/documents/${id}`, { method: "PUT", body: JSON.stringify({ title, content, version }) }),
  remove: (id: number) =>
    request(`/documents/${id}`, { method: "DELETE" }),
  share: (id: number, email: string) =>
    request(`/documents/${id}/share`, { method: "POST", body: JSON.stringify({ email }) }),
  collaborators: (id: number): Promise<Collaborator[]> =>
    request(`/documents/${id}/share`),
  removeCollaborator: (id: number, userId: number) =>
    request(`/documents/${id}/share/${userId}`, { method: "DELETE" }),
};

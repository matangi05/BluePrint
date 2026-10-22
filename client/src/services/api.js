import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 5000,
  withCredentials: true,
});

export async function getCurrentUser() {
  const { data } = await api.get("/auth/me");
  return data.user;
}

export async function register(username, password) {
  const { data } = await api.post("/auth/register", { username, password });
  return data.user;
}

export async function login(username, password) {
  const { data } = await api.post("/auth/login", { username, password });
  return data.user;
}

export async function logout() {
  await api.post("/auth/logout");
}

export async function getProjects() {
  const { data } = await api.get("/projects");
  return data.projects;
}

export async function createProject(name, description = "", schema = null) {
  const { data } = await api.post("/projects", {
    name,
    description,
    ...(schema ? { workspace: { id: schema.id, name: schema.name, description: "", schema } } : {}),
  });
  return data.project;
}

export async function updateProject(projectId, details) {
  const { data } = await api.patch(`/projects/${encodeURIComponent(projectId)}`, details);
  return data.project;
}

export async function createWorkspace(projectId, schema, description = "") {
  const { data } = await api.post(`/projects/${encodeURIComponent(projectId)}/workspaces`, {
    workspace: { id: schema.id, name: schema.name, description, schema },
  });
  return data.workspace;
}

export async function updateWorkspace(projectId, workspaceId, details) {
  const { data } = await api.patch(
    `/projects/${encodeURIComponent(projectId)}/workspaces/${encodeURIComponent(workspaceId)}`,
    details,
  );
  return data.workspace;
}

export async function saveWorkspace(schema, description = "") {
  const { data } = await api.put(`/projects/workspaces/${encodeURIComponent(schema.id)}`, {
    workspace: { id: schema.id, name: schema.name, description, schema },
  });
  return data.workspace;
}

export async function deleteProject(projectId) {
  await api.delete(`/projects/${encodeURIComponent(projectId)}`);
}

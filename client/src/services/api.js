import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  timeout: 5000,
});

export async function getProjects() {
  const { data } = await api.get("/schemas");
  return data.projects;
}

export async function saveProject(project) {
  const { data } = await api.put(`/schemas/${encodeURIComponent(project.id)}`, {
    name: project.name,
    schema: project,
  });
  return data.project;
}

export async function deleteProject(projectId) {
  await api.delete(`/schemas/${encodeURIComponent(projectId)}`);
}

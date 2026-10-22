import { useEffect, useState } from "react";
import { createEmptySchema } from "../domain/schema.js";
import {
  createProject,
  createWorkspace,
  deleteProject,
  getProjects,
  updateProject,
  updateWorkspace,
} from "../services/api.js";
import styles from "./ProjectsPage.module.css";

const LEGACY_DRAFT_KEY = "blueprint.schema.v1";

function formatCreatedAt(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function readLegacyDraft() {
  try {
    const value = localStorage.getItem(LEGACY_DRAFT_KEY);
    if (!value) return null;
    const draft = JSON.parse(value);
    return draft && typeof draft.id === "string" && typeof draft.name === "string"
      && Array.isArray(draft.tables) && Array.isArray(draft.relationships)
      ? draft
      : null;
  } catch (storageError) {
    console.error("Could not read the previous browser draft:", storageError);
    return null;
  }
}

export default function ProjectsPage({ user, onLogout, onOpenWorkspace }) {
  const [projects, setProjects] = useState([]);
  const [legacyDraft, setLegacyDraft] = useState(readLegacyDraft);
  const [isLoading, setIsLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [detailsName, setDetailsName] = useState("");
  const [detailsDescription, setDetailsDescription] = useState("");
  const [projectSearch, setProjectSearch] = useState("");

  useEffect(() => {
    let cancelled = false;
    getProjects()
      .then((loadedProjects) => { if (!cancelled) setProjects(loadedProjects); })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.response?.data?.error ?? "Could not load your projects.");
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, []);

  function openDialog(kind, project = null, workspace = null) {
    setError("");
    setDetailsName(project?.name ?? workspace?.name ?? "");
    setDetailsDescription(project?.description ?? workspace?.description ?? "");
    setDialog({
      kind,
      projectId: project?.id,
      workspaceId: workspace?.id,
      createdAt: workspace?.createdAt ?? project?.createdAt,
    });
  }

  async function handleSaveDialog(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (dialog.kind === "createProject") {
        const project = await createProject(detailsName, detailsDescription);
        setProjects((current) => [project, ...current]);
      } else if (dialog.kind === "editProject") {
        const updatedProject = await updateProject(dialog.projectId, {
          name: detailsName,
          description: detailsDescription,
        });
        setProjects((current) => current.map((project) => project.id === updatedProject.id ? updatedProject : project));
      } else if (dialog.kind === "createWorkspace") {
        const schema = createEmptySchema(detailsName.trim());
        const workspace = await createWorkspace(dialog.projectId, schema, detailsDescription);
        setProjects((current) => current.map((project) => (
          project.id === dialog.projectId ? { ...project, workspaces: [...project.workspaces, workspace] } : project
        )));
      } else {
        const updatedWorkspace = await updateWorkspace(dialog.projectId, dialog.workspaceId, {
          name: detailsName,
          description: detailsDescription,
        });
        setProjects((current) => current.map((project) => (
          project.id === dialog.projectId
            ? { ...project, workspaces: project.workspaces.map((workspace) => (
              workspace.id === dialog.workspaceId ? updatedWorkspace : workspace
            )) }
            : project
        )));
      }
      setDialog(null);
    } catch (requestError) {
      setError(requestError.response?.data?.error ?? "Could not save these details.");
    } finally {
      setBusy(false);
    }
  }

  async function handleImportDraft() {
    if (!legacyDraft) return;
    setBusy(true);
    setError("");
    try {
      const projectName = `${legacyDraft.name.trim() || "Imported schema"} project`;
      const project = await createProject(projectName, "", legacyDraft);
      setProjects((current) => [project, ...current]);
      localStorage.removeItem(LEGACY_DRAFT_KEY);
      setLegacyDraft(null);
    } catch (requestError) {
      setError(requestError.response?.data?.error ?? "Could not import the browser draft.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteProject(project) {
    if (!window.confirm(`Delete "${project.name}" and all of its workspaces?`)) return;
    setError("");
    try {
      await deleteProject(project.id);
      setProjects((current) => current.filter((item) => item.id !== project.id));
    } catch (requestError) {
      setError(requestError.response?.data?.error ?? "Could not delete the project.");
    }
  }

  const filteredProjects = projects.filter((project) => (
    `${project.name} ${project.description ?? ""}`.toLowerCase().includes(projectSearch.trim().toLowerCase())
  ));
  const workspaceCount = projects.reduce((total, project) => total + project.workspaces.length, 0);
  const tableCount = projects.reduce((total, project) => (
    total + project.workspaces.reduce((workspaceTotal, workspace) => (
      workspaceTotal + workspace.schema.tables.length
    ), 0)
  ), 0);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <a className={styles.brand} href="/" aria-label="BluePrint home"><span>B</span>BluePrint</a>
        <div className={styles.account}>
          <span>{user.username}</span>
          <button type="button" onClick={onLogout}>Sign out</button>
        </div>
      </header>
      <section className={styles.content}>
        <div className={styles.heading}>
          <div>
            <p className={styles.eyebrow}>SCHEMA DESIGN HUB</p>
            <h1>Good to see you, {user.username}</h1>
            <p>Keep your database projects organized and move each schema from idea to SQL.</p>
          </div>
          <button className={styles.primary} type="button" onClick={() => openDialog("createProject")} disabled={busy}>＋ New project</button>
        </div>
        <section className={styles.overview} aria-label="Workspace overview">
          <div className={styles.overviewIntro}>
            <span className={styles.overviewMark} aria-hidden="true">✳</span>
            <div>
              <strong>Your design overview</strong>
              <span>A snapshot of the work across your account.</span>
            </div>
          </div>
          <div className={styles.stats}>
            <div className={styles.stat}>
              <span className={styles.statIcon}>▦</span>
              <span><strong>{isLoading ? "—" : projects.length}</strong><small>Projects</small></span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statIcon}>◇</span>
              <span><strong>{isLoading ? "—" : workspaceCount}</strong><small>Workspaces</small></span>
            </div>
            <div className={styles.stat}>
              <span className={styles.statIcon}>▤</span>
              <span><strong>{isLoading ? "—" : tableCount}</strong><small>Tables modeled</small></span>
            </div>
          </div>
        </section>
        <section className={styles.workflow} aria-label="Schema design workflow">
          <div className={styles.workflowHeading}>
            <div>
              <p className={styles.eyebrow}>A SIMPLE WORKFLOW</p>
              <h2>From first table to working SQL</h2>
            </div>
            <span>Three steps, one clear schema.</span>
          </div>
          <div className={styles.workflowSteps}>
            <div className={styles.workflowStep}>
              <span>01</span>
              <div><strong>Organize</strong><small>Group related designs into projects and workspaces.</small></div>
            </div>
            <div className={styles.workflowConnector} aria-hidden="true">→</div>
            <div className={styles.workflowStep}>
              <span>02</span>
              <div><strong>Model</strong><small>Build tables and connect them on the visual canvas.</small></div>
            </div>
            <div className={styles.workflowConnector} aria-hidden="true">→</div>
            <div className={styles.workflowStep}>
              <span>03</span>
              <div><strong>Validate & export</strong><small>Resolve schema issues, then export deterministic SQL.</small></div>
            </div>
          </div>
        </section>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {legacyDraft && (
          <div className={styles.importNotice}>
            <span>A schema saved in this browser is ready to import into your account.</span>
            <button type="button" onClick={handleImportDraft} disabled={busy}>Import previous draft</button>
          </div>
        )}
        {!isLoading && projects.length > 0 && (
          <div className={styles.listToolbar}>
            <span>{projects.length} {projects.length === 1 ? "project" : "projects"}</span>
            <label className={styles.search}>
              <span aria-hidden="true">⌕</span>
              <input aria-label="Search projects" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Search your projects" />
            </label>
          </div>
        )}
        {isLoading ? <p className={styles.empty}>Loading projects…</p> : projects.length === 0 ? (
          <div className={styles.emptyCard}>
            <strong>No projects yet</strong>
            <span>Create a project to start designing a schema.</span>
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className={styles.emptyCard}>
            <strong>No matching projects</strong>
            <span>Try a different name or description.</span>
          </div>
        ) : (
          <div className={styles.projectList}>
            {filteredProjects.map((project) => (
              <article className={styles.projectCard} key={project.id}>
                <div className={styles.projectHeading}>
                  <div className={styles.projectTitle}>
                    <div><span className={styles.projectIcon}>▦</span><h2>{project.name}</h2></div>
                    {project.description && <p>{project.description}</p>}
                    <div className={styles.projectMeta}>
                      {formatCreatedAt(project.createdAt) && <span>Created {formatCreatedAt(project.createdAt)}</span>}
                      <span>{project.workspaces.length} {project.workspaces.length === 1 ? "workspace" : "workspaces"}</span>
                      <span>{project.workspaces.reduce((total, workspace) => total + workspace.schema.tables.length, 0)} tables</span>
                    </div>
                  </div>
                  <div className={styles.projectActions}>
                    <button type="button" onClick={() => openDialog("createWorkspace", project)} disabled={busy}>＋ New workspace</button>
                    <button type="button" onClick={() => openDialog("editProject", project)}>Edit</button>
                    <button type="button" className={styles.delete} onClick={() => handleDeleteProject(project)}>Delete</button>
                  </div>
                </div>
                {project.workspaces.length === 0 ? (
                  <button type="button" className={styles.firstWorkspace} onClick={() => openDialog("createWorkspace", project)}>
                    <span>＋</span><strong>Add the first workspace</strong><small>Create a schema diagram inside this project</small>
                  </button>
                ) : (
                  <div className={styles.workspaceList}>
                    {project.workspaces.map((workspace) => (
                      <div className={styles.workspaceEntry} key={workspace.id}>
                        <span className={styles.diagramIcon}>◇</span>
                        <span className={styles.workspaceInfo}>
                          <strong>{workspace.name}</strong>
                          {workspace.description && <small className={styles.workspaceDescription}>{workspace.description}</small>}
                          <small>
                            {formatCreatedAt(workspace.createdAt) && `Created ${formatCreatedAt(workspace.createdAt)} · `}
                            {workspace.schema.tables.length} tables · {workspace.schema.relationships.length} relationships
                          </small>
                        </span>
                        <button type="button" className={styles.workspaceEdit} onClick={() => openDialog("editWorkspace", project, workspace)}>Edit</button>
                        <button type="button" className={styles.workspaceOpen} onClick={() => onOpenWorkspace(project, workspace)}>Open workspace <span>→</span></button>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      {dialog && (
        <div className={styles.modalBackdrop} onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setDialog(null);
        }}>
          <form className={styles.dialog} onSubmit={handleSaveDialog} role="dialog" aria-modal="true" aria-labelledby="details-title">
            <div className={styles.dialogHeading}>
              <div>
                <span className={styles.eyebrow}>{dialog.kind.includes("Project") ? "PROJECT" : "WORKSPACE"}</span>
                <h2 id="details-title">
                  {dialog.kind === "createProject" ? "Create a project"
                    : dialog.kind === "editProject" ? "Edit project"
                      : dialog.kind === "createWorkspace" ? "Create a workspace" : "Edit workspace"}
                </h2>
                <p>
                  {dialog.kind === "createProject" ? "Give this project a name and a short description."
                    : dialog.kind === "editProject" ? "Update the project details."
                      : dialog.kind === "createWorkspace" ? "Name this schema workspace and describe what it will contain."
                        : "Update this workspace’s details."}
                </p>
              </div>
              <button className={styles.dialogClose} type="button" onClick={() => setDialog(null)} aria-label="Close dialog" disabled={busy}>×</button>
            </div>
            <label className={styles.dialogLabel}>
              {dialog.kind.includes("Project") ? "Project name" : "Workspace name"}
              <input autoFocus required maxLength={120} value={detailsName} onChange={(event) => setDetailsName(event.target.value)} placeholder={dialog.kind.includes("Project") ? "e.g. Customer portal" : "e.g. Core database"} />
            </label>
            <label className={styles.dialogLabel}>
              Description <span className={styles.optional}>Optional</span>
              <textarea maxLength={2000} rows={4} value={detailsDescription} onChange={(event) => setDetailsDescription(event.target.value)} placeholder={dialog.kind.includes("Project") ? "What are you building?" : "What part of the system does this schema describe?"} />
            </label>
            {formatCreatedAt(dialog.createdAt) && (
              <p className={styles.createdAt}>Created on {formatCreatedAt(dialog.createdAt)}</p>
            )}
            {error && <p className={styles.error} role="alert">{error}</p>}
            <div className={styles.dialogActions}>
              <button type="button" onClick={() => setDialog(null)} disabled={busy}>Cancel</button>
              <button type="submit" disabled={busy}>{busy ? "Saving…" : dialog.kind.startsWith("create") ? "Create" : "Save changes"}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MarkerType } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import DesignerHeader from "../features/schema-designer/components/DesignerHeader.jsx";
import RelationshipDialog from "../features/schema-designer/components/RelationshipDialog.jsx";
import SchemaCanvas from "../features/schema-designer/components/SchemaCanvas.jsx";
import SchemaInspector from "../features/schema-designer/components/SchemaInspector.jsx";
import SqlPreviewDialog from "../features/schema-designer/components/SqlPreviewDialog.jsx";
import TableEditor from "../features/schema-designer/components/TableEditor.jsx";
import WorkspaceSidebar from "../features/schema-designer/components/WorkspaceSidebar.jsx";
import {
  createEmptySchema,
  createId,
  createRelationship,
  createTable,
  deleteTable,
  generatePostgresSql,
  validateSchema,
  validateTableUpdate,
} from "../domain/schema.js";
import { deleteProject, getProjects, saveProject } from "../services/api.js";
import workspaceStyles from "../features/schema-designer/SchemaDesignerWorkspace.module.css";
import dialogStyles from "../features/schema-designer/SchemaDesignerDialogs.module.css";

const STORAGE_KEY = "blueprint.schema.v1";

function hasStoredSchema() {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    console.error("Could not check browser storage:", error);
    return false;
  }
}

function isSchemaDocument(value) {
  return value !== null
    && typeof value === "object"
    && typeof value.id === "string"
    && typeof value.name === "string"
    && Array.isArray(value.tables)
    && value.tables.every((table) => (
      table !== null
      && typeof table === "object"
      && typeof table.id === "string"
      && typeof table.name === "string"
      && Array.isArray(table.columns)
    ))
    && Array.isArray(value.relationships);
}

function createStarterSchema() {
  const schema = createEmptySchema("Product workspace");
  const users = createTable("users", { x: 80, y: 90 });
  const projects = createTable("projects", { x: 420, y: 80 });
  const tasks = createTable("tasks", { x: 760, y: 200 });
  const ownerId = { id: createId(), name: "owner_id", type: "UUID", primaryKey: false, unique: false, nullable: false };
  const projectId = { id: createId(), name: "project_id", type: "UUID", primaryKey: false, unique: false, nullable: false };
  users.columns.push(
    { id: createId(), name: "email", type: "VARCHAR", primaryKey: false, unique: true, nullable: false },
    { id: createId(), name: "created_at", type: "TIMESTAMPTZ", primaryKey: false, unique: false, nullable: false },
  );
  projects.columns.push(ownerId, { id: createId(), name: "name", type: "TEXT", primaryKey: false, unique: false, nullable: false });
  tasks.columns.push(projectId, { id: createId(), name: "title", type: "TEXT", primaryKey: false, unique: false, nullable: false });
  schema.tables = [users, projects, tasks];
  schema.relationships = [
    createRelationship(projects, ownerId, users, users.columns[0], "CASCADE"),
    createRelationship(tasks, projectId, projects, projects.columns[0], "CASCADE"),
  ];
  return schema;
}

function loadInitialSchema() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return createStarterSchema();
    const parsed = JSON.parse(saved);
    if (!isSchemaDocument(parsed)) throw new Error("Saved schema has an invalid structure.");
    return parsed;
  } catch (error) {
    console.error("Could not read the saved schema:", error);
    return createStarterSchema();
  }
}

export default function SchemaDesignerPage() {
  const [hasLocalProject] = useState(hasStoredSchema);
  const [schema, setSchema] = useState(loadInitialSchema);
  const initialSchemaId = useRef(schema.id);
  const [activePanel, setActivePanel] = useState("tables");
  const [editingTableId, setEditingTableId] = useState(null);
  const [isCreatingRelationship, setIsCreatingRelationship] = useState(false);
  const [sqlOpen, setSqlOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [syncStatus, setSyncStatus] = useState("syncing");
  const [serverInitialized, setServerInitialized] = useState(false);
  const [copied, setCopied] = useState(false);
  const issues = useMemo(() => validateSchema(schema), [schema]);
  const sql = useMemo(() => {
    try {
      return generatePostgresSql(schema);
    } catch (error) {
      console.error("Could not generate PostgreSQL SQL:", error);
      return "";
    }
  }, [schema]);

  const saveToServer = useCallback(async (project) => {
    setSyncStatus("syncing");
    try {
      await saveProject(project);
      setSyncStatus("synced");
    } catch (error) {
      console.error("Could not sync schema to the server:", error);
      setSyncStatus("local");
      setNotice("Saved on this device. Start the API and database to enable cloud sync.");
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(schema));
    } catch (error) {
      console.error("Could not save the schema in this browser:", error);
      window.setTimeout(() => setNotice("Browser storage is unavailable. Export the SQL to keep a copy of your work."), 0);
    }
  }, [schema]);

  useEffect(() => {
    if (!serverInitialized) return undefined;
    const timer = window.setTimeout(() => saveToServer(schema), 700);
    return () => window.clearTimeout(timer);
  }, [schema, saveToServer, serverInitialized]);

  useEffect(() => {
    let cancelled = false;
    async function loadRemoteProjects() {
      try {
        const remoteProjects = await getProjects();
        if (cancelled || !Array.isArray(remoteProjects)) return;
        const remote = hasLocalProject
          ? remoteProjects.find((project) => project.id === initialSchemaId.current)
          : remoteProjects[0];
        if (remote?.schema && !isSchemaDocument(remote.schema)) {
          throw new Error("The server returned a schema with an invalid structure.");
        }
        if (remote?.schema && !hasLocalProject) setSchema(remote.schema);
        setSyncStatus("synced");
      } catch (error) {
        if (!cancelled) {
          console.error("Could not load schema projects from the server:", error);
          setSyncStatus("local");
        }
      } finally {
        if (!cancelled) setServerInitialized(true);
      }
    }
    loadRemoteProjects();
    return () => { cancelled = true; };
  }, [hasLocalProject]);

  const nodes = useMemo(() => schema.tables.map((table) => ({
    id: table.id,
    type: "table",
    position: table.position ?? { x: 80, y: 80 },
    data: {
      label: table.name,
      columns: table.columns,
      onEdit: () => setEditingTableId(table.id),
    },
  })), [schema.tables]);
  const edges = useMemo(() => schema.relationships.map((relationship) => {
    const source = schema.tables.find((table) => table.id === relationship.sourceTableId);
    const target = schema.tables.find((table) => table.id === relationship.targetTableId);
    const sourceColumn = source?.columns.find((column) => column.id === relationship.sourceColumnId);
    const targetColumn = target?.columns.find((column) => column.id === relationship.targetColumnId);
    return {
      id: relationship.id,
      source: relationship.sourceTableId,
      target: relationship.targetTableId,
      sourceHandle: `source-${relationship.sourceColumnId}`,
      targetHandle: `target-${relationship.targetColumnId}`,
      label: sourceColumn && targetColumn ? `${sourceColumn.name} → ${targetColumn.name}` : "",
      markerEnd: { type: MarkerType.ArrowClosed, color: "#84918b" },
      style: { stroke: "#84918b", strokeWidth: 1.6 },
      labelStyle: { fill: "#52615b", fontWeight: 600, fontSize: 10 },
      labelBgStyle: { fill: "#ffffff", fillOpacity: 0.95 },
    };
  }), [schema.relationships, schema.tables]);

  function updateTable(updatedTable) {
    const issuesForTable = validateTableUpdate(schema, updatedTable);
    if (issuesForTable.length > 0) return issuesForTable;

    setSchema((current) => ({
      ...current,
      tables: current.tables.map((table) => table.id === updatedTable.id ? updatedTable : table),
    }));
    setEditingTableId(null);
    return [];
  }

  function addTable() {
    const table = createTable(`table_${schema.tables.length + 1}`, { x: 160 + schema.tables.length * 60, y: 140 + schema.tables.length * 40 });
    setSchema((current) => ({ ...current, tables: [...current.tables, table] }));
    setEditingTableId(table.id);
  }

  function removeTable(tableId) {
    const result = deleteTable(schema, tableId);
    if (!result.deleted) {
      const confirmed = window.confirm(`This table is used by ${result.relationshipsRemoved} relationship(s). Delete it and remove those relationships?`);
      if (!confirmed) return;
      setSchema(deleteTable(schema, tableId, { cascade: true }).schema);
      setEditingTableId(null);
      return;
    }
    setSchema(result.schema);
    setEditingTableId(null);
  }

  function addRelationship(relationship) {
    const candidate = { ...schema, relationships: [...schema.relationships, relationship] };
    const relationshipIssues = validateSchema(candidate).filter((issue) => issue.relationshipId === relationship.id);
    if (relationshipIssues.length > 0) return relationshipIssues;
    setSchema(candidate);
    setIsCreatingRelationship(false);
    return [];
  }

  const onNodesChange = useCallback((changes) => {
    const positionChanges = changes.filter((change) => change.type === "position" && change.position);
    if (positionChanges.length === 0) return;
    setSchema((current) => ({
      ...current,
      tables: current.tables.map((table) => {
        const change = positionChanges.find((item) => item.id === table.id);
        return change ? { ...table, position: change.position } : table;
      }),
    }));
  }, []);

  async function copySql() {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch (error) {
      console.error("Could not copy SQL to the clipboard:", error);
      setNotice("Clipboard access is unavailable. Select and copy the SQL directly.");
    }
  }

  function exportSql() {
    const blob = new Blob([sql], { type: "text/sql;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${schema.name.trim().replace(/[^a-z0-9_-]+/gi, "_") || "schema"}.sql`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function createNewSchema() {
    if (schema.tables.length && !window.confirm("Start a new schema? This will replace the current draft on this device.")) return;
    setSchema(createEmptySchema("Untitled schema"));
    setNotice("New schema created. Add a table to get started.");
  }

  async function deleteCurrentProject() {
    if (!window.confirm("Delete this schema from this device and the server?")) return;
    try {
      await deleteProject(schema.id);
    } catch (error) {
      console.error("Could not delete the remote schema:", error);
      setNotice("The local schema was deleted, but remote deletion failed.");
    }
    const nextSchema = createEmptySchema("Untitled schema");
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSchema));
    setSchema(nextSchema);
    setNotice("Schema cleared.");
  }

  function copySchemaName(name) {
    setSchema((current) => ({ ...current, name }));
  }

  const editingTable = schema.tables.find((table) => table.id === editingTableId);
  const syncLabel = syncStatus === "synced" ? "All changes saved" : syncStatus === "syncing" ? "Saving…" : "Saved on this device";

  return (
    <main className={`app-shell ${workspaceStyles.page}`}>
      <DesignerHeader
        schema={schema}
        issues={issues}
        syncStatus={syncStatus}
        syncLabel={syncLabel}
        onNameChange={copySchemaName}
        onViewSql={() => setSqlOpen(true)}
        onExportSql={exportSql}
        onDeleteProject={deleteCurrentProject}
      />
      <div className={`workspace ${workspaceStyles.workspace}`}>
        <WorkspaceSidebar
          tables={schema.tables}
          relationshipCount={schema.relationships.length}
          activePanel={activePanel}
          onNewSchema={createNewSchema}
          onSelectPanel={setActivePanel}
          onSelectTable={setEditingTableId}
          onAddTable={addTable}
        />
        <SchemaCanvas
          activePanel={activePanel}
          schema={schema}
          nodes={nodes}
          edges={edges}
          issues={issues}
          onNodesChange={onNodesChange}
          onAddTable={addTable}
          onCreateRelationship={() => setIsCreatingRelationship(true)}
          onReviewIssues={() => setSqlOpen(true)}
          onDeleteRelationship={(relationshipId) => setSchema((current) => ({
            ...current,
            relationships: current.relationships.filter((item) => item.id !== relationshipId),
          }))}
        />
        {activePanel === "relationships" && <SchemaInspector tables={schema.tables} relationshipCount={schema.relationships.length} issues={issues} />}
      </div>

      {notice && <div className={`toast ${dialogStyles.dialogLayer}`} role="status"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}
      {sqlOpen && <SqlPreviewDialog schema={schema} issues={issues} sql={sql} copied={copied} onClose={() => setSqlOpen(false)} onCopy={copySql} onExport={exportSql} />}
      {editingTable && <TableEditor table={editingTable} onSave={updateTable} onDelete={removeTable} onClose={() => setEditingTableId(null)} />}
      {isCreatingRelationship && <RelationshipDialog tables={schema.tables} onClose={() => setIsCreatingRelationship(false)} onSave={addRelationship} />}
    </main>
  );
}

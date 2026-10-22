import { useCallback, useEffect, useMemo, useState } from "react";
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
  createTable,
  deleteTable,
  generatePostgresSql,
  validateSchema,
  validateTableUpdate,
} from "../domain/schema.js";
import { saveWorkspace } from "../services/api.js";
import workspaceStyles from "../features/schema-designer/SchemaDesignerWorkspace.module.css";
import dialogStyles from "../features/schema-designer/SchemaDesignerDialogs.module.css";

function loadWorkspaceDraft(workspace, storageKey) {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return { schema: workspace.schema, description: workspace.description ?? "" };
    const draft = JSON.parse(saved);
    const localSchema = draft?.schema;
    if (
      localSchema?.id === workspace.id
      && Array.isArray(localSchema.tables)
      && Array.isArray(localSchema.relationships)
      && Number(draft.savedAt) > Date.parse(workspace.updatedAt)
    ) {
      return { schema: localSchema, description: draft.description ?? workspace.description ?? "" };
    }
  } catch (error) {
    console.error("Could not read the local workspace draft:", error);
  }
  return { schema: workspace.schema, description: workspace.description ?? "" };
}

export default function SchemaDesignerPage({ user, workspace, project, onBack }) {
  const storageKey = `blueprint.schema.v1.${user.id}.${workspace.id}`;
  const [initialDraft] = useState(() => loadWorkspaceDraft(workspace, storageKey));
  const [schema, setSchema] = useState(initialDraft.schema);
  const [activePanel, setActivePanel] = useState("tables");
  const [editingTableId, setEditingTableId] = useState(null);
  const [isCreatingRelationship, setIsCreatingRelationship] = useState(false);
  const [isEditingWorkspaceDetails, setIsEditingWorkspaceDetails] = useState(false);
  const [workspaceNameDraft, setWorkspaceNameDraft] = useState(schema.name);
  const [workspaceDescription, setWorkspaceDescription] = useState(initialDraft.description);
  const [workspaceDescriptionDraft, setWorkspaceDescriptionDraft] = useState(initialDraft.description);
  const [sqlOpen, setSqlOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const [syncStatus, setSyncStatus] = useState("syncing");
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

  const saveToServer = useCallback(async (workspaceDocument, description = workspaceDescription) => {
    setSyncStatus("syncing");
    try {
      await saveWorkspace(workspaceDocument, description);
      setSyncStatus("synced");
      return true;
    } catch (error) {
      console.error("Could not sync schema to the server:", error);
      setSyncStatus("local");
      setNotice("Could not sync changes. A local draft is saved; retry before leaving this workspace.");
      return false;
    }
  }, [workspaceDescription]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({ schema, description: workspaceDescription, savedAt: Date.now() }));
    } catch (error) {
      console.error("Could not save the schema in this browser:", error);
      window.setTimeout(() => setNotice("Browser storage is unavailable. Export the SQL to keep a copy of your work."), 0);
    }
  }, [schema, storageKey, workspaceDescription]);

  useEffect(() => {
    const timer = window.setTimeout(() => saveToServer(schema), 700);
    return () => window.clearTimeout(timer);
  }, [schema, saveToServer]);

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
    if (!window.confirm("Reset this workspace? This will remove all of its tables and relationships.")) return;
    setSchema({ ...createEmptySchema("Untitled workspace"), id: schema.id });
    setNotice("Workspace reset. Add a table to get started.");
  }

  function copySchemaName(name) {
    setSchema((current) => ({ ...current, name }));
  }

  async function saveWorkspaceDetails() {
    const updatedSchema = { ...schema, name: workspaceNameDraft.trim() };
    if (!updatedSchema.name) {
      setNotice("Workspace name cannot be empty.");
      return;
    }
    if (await saveToServer(updatedSchema, workspaceDescriptionDraft)) {
      setSchema(updatedSchema);
      setWorkspaceDescription(workspaceDescriptionDraft.trim());
      setWorkspaceDescriptionDraft(workspaceDescriptionDraft.trim());
      setIsEditingWorkspaceDetails(false);
    }
  }

  async function handleBack() {
    if (await saveToServer(schema)) onBack();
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
        project={project}
        onBack={handleBack}
        onRetrySave={() => saveToServer(schema)}
        onEditDetails={() => {
          setWorkspaceNameDraft(schema.name);
          setWorkspaceDescriptionDraft(workspaceDescription);
          setIsEditingWorkspaceDetails(true);
        }}
        onNameChange={copySchemaName}
        onViewSql={() => setSqlOpen(true)}
        onExportSql={exportSql}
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
      {isEditingWorkspaceDetails && (
        <div className={`modal-backdrop ${dialogStyles.dialogLayer}`}>
          <section className="dialog workspace-details-dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-details-title">
            <div className="dialog-heading">
              <div><span className="eyebrow">WORKSPACE SETTINGS</span><h2 id="workspace-details-title">Workspace details</h2></div>
              <button className="icon-button" type="button" onClick={() => setIsEditingWorkspaceDetails(false)} aria-label="Close workspace details">×</button>
            </div>
            <label className="field-label">Name<input maxLength={120} value={workspaceNameDraft} onChange={(event) => setWorkspaceNameDraft(event.target.value)} /></label>
            <label className="field-label">Description<textarea maxLength={2000} rows={5} value={workspaceDescriptionDraft} onChange={(event) => setWorkspaceDescriptionDraft(event.target.value)} placeholder="What does this workspace contain?" /></label>
            <div className="dialog-actions">
              <button className="button secondary" type="button" onClick={() => setIsEditingWorkspaceDetails(false)}>Cancel</button>
              <button className="button primary" type="button" onClick={saveWorkspaceDetails}>Save details</button>
            </div>
          </section>
        </div>
      )}
      {sqlOpen && <SqlPreviewDialog schema={schema} issues={issues} sql={sql} copied={copied} onClose={() => setSqlOpen(false)} onCopy={copySql} onExport={exportSql} />}
      {editingTable && <TableEditor table={editingTable} onSave={updateTable} onDelete={removeTable} onClose={() => setEditingTableId(null)} />}
      {isCreatingRelationship && <RelationshipDialog tables={schema.tables} onClose={() => setIsCreatingRelationship(false)} onSave={addRelationship} />}
    </main>
  );
}

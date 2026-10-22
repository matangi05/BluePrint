import styles from "../SchemaDesignerWorkspace.module.css";

export default function WorkspaceSidebar({
  tables,
  relationshipCount,
  activePanel,
  onNewSchema,
  onSelectPanel,
  onSelectTable,
  onAddTable,
}) {
  return (
    <aside className={`sidebar ${styles.workspace}`}>
      <div className="sidebar-head"><span className="eyebrow">WORKSPACE</span><button className="icon-button" onClick={onNewSchema} title="Reset workspace" aria-label="Reset workspace">↻</button></div>
      <button className={`workspace-item${activePanel === "tables" ? " active" : ""}`} onClick={() => onSelectPanel("tables")}><span className="workspace-icon">▦</span><span>Schema designer</span></button>
      <div className="sidebar-section-head"><span>SCHEMA OBJECTS</span><span>{tables.length}</span></div>
      <div className="table-list">
        {tables.map((table) => (
          <button className="table-list-item" key={table.id} onClick={() => onSelectTable(table.id)}>
            <span className="table-list-icon">▤</span><span className="table-list-label">{table.name}</span><span className="table-list-meta">{table.columns.length}</span>
          </button>
        ))}
        {tables.length === 0 && <p className="empty-sidebar">Your tables will appear here.</p>}
      </div>
      <button className="add-table-link" onClick={onAddTable}>＋ <span>Add table</span></button>
      <div className="sidebar-bottom">
        <div className="database-card">
          <div className="database-icon">⌁</div>
          <div><strong>PostgreSQL</strong><span>Schema target</span></div>
          <span className="database-status" />
        </div>
        <button className={`workspace-item${activePanel === "relationships" ? " active" : ""}`} onClick={() => onSelectPanel("relationships")}><span className="workspace-icon">⌁</span><span>Relationships</span><span className="nav-count">{relationshipCount}</span></button>
      </div>
    </aside>
  );
}

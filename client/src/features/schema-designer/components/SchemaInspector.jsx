import styles from "../SchemaDesignerWorkspace.module.css";

export default function SchemaInspector({ tables, relationshipCount, issues }) {
  return (
    <aside className={`inspector ${styles.workspace}`}>
      <div className="inspector-heading"><span className="eyebrow">SCHEMA OVERVIEW</span><h3>At a glance</h3></div>
      <div className="overview-stat"><span>Tables</span><strong>{tables.length}</strong></div>
      <div className="overview-stat"><span>Columns</span><strong>{tables.reduce((count, table) => count + table.columns.length, 0)}</strong></div>
      <div className="overview-stat"><span>Relationships</span><strong>{relationshipCount}</strong></div>
      <div className="inspector-divider" />
      <span className="eyebrow">VALIDATION</span>
      <div className={`inspector-health${issues.length ? " warning" : ""}`}><span>{issues.length ? "!" : "✓"}</span><div><strong>{issues.length ? `${issues.length} issues` : "All checks passed"}</strong><small>{issues.length ? "Review before exporting SQL" : "Ready to export"}</small></div></div>
      {issues.map((issue, index) => <p className="inspector-issue" key={`${issue.rule}-${index}`}>{issue.message}</p>)}
    </aside>
  );
}

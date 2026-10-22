import styles from "../SchemaDesignerDialogs.module.css";

export default function SqlPreviewDialog({ schema, issues, sql, copied, onClose, onCopy, onExport }) {
  return (
    <div className={`modal-backdrop ${styles.dialogLayer}`} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog sql-dialog">
        <div className="dialog-heading"><div><span className="eyebrow">POSTGRESQL</span><h2>SQL preview</h2></div><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>
        {issues.length > 0 && <div className="issue-box"><strong>Fix these issues before exporting</strong>{issues.map((issue, index) => <p key={`${issue.rule}-${index}`}>• {issue.message}</p>)}</div>}
        <pre className="sql-code"><code>{sql || "-- Add a table to generate SQL."}</code></pre>
        <div className="dialog-actions"><span className="sql-note">{schema.tables.length} table{schema.tables.length === 1 ? "" : "s"} · PostgreSQL DDL</span><div><button className="button secondary" onClick={onCopy} disabled={!sql}>{copied ? "Copied!" : "Copy SQL"}</button><button className="button primary" onClick={onExport} disabled={issues.length > 0 || !sql}>Download .sql</button></div></div>
      </section>
    </div>
  );
}

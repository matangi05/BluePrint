import styles from "../SchemaDesignerWorkspace.module.css";

export default function DesignerHeader({ schema, issues, syncStatus, syncLabel, onNameChange, onViewSql, onExportSql, onDeleteProject }) {
  return (
    <header className={`topbar ${styles.workspace}`}>
      <a className="brand" href="/" aria-label="BluePrint home"><span className="brand-mark">B</span><span>BluePrint</span></a>
      <div className="topbar-divider" />
      <div className="project-title">
        <input aria-label="Schema name" value={schema.name} onChange={(event) => onNameChange(event.target.value)} />
        <span className={`save-state ${syncStatus}`}><i />{syncLabel}</span>
      </div>
      <div className="topbar-actions">
        <button className="button secondary top-action" onClick={onViewSql}><span className="button-glyph">&lt;/&gt;</span> View SQL</button>
        <button className="button primary top-action" onClick={onExportSql} disabled={issues.length > 0 || schema.tables.length === 0}>Export SQL <span className="button-glyph">↓</span></button>
        <button className="icon-button top-more" onClick={onDeleteProject} title="Delete this schema" aria-label="Delete this schema">···</button>
      </div>
    </header>
  );
}

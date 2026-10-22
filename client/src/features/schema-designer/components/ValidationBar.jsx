import styles from "../SchemaDesignerWorkspace.module.css";

export default function ValidationBar({ issues, tables, relationships, onReview }) {
  return (
    <div className={`validation-bar${issues.length ? " has-errors" : ""} ${styles.workspace}`}>
      <span className={`validation-icon${issues.length ? " error" : ""}`}>{issues.length ? "!" : "✓"}</span>
      <div className="validation-summary"><strong>{issues.length ? `${issues.length} issue${issues.length === 1 ? "" : "s"} to resolve` : "Schema looks good"}</strong><span>{issues.length ? issues[0].message : "No foreign-key, type, or nullable constraints found."}</span></div>
      {issues.length > 0 && <button className="text-button" onClick={onReview}>Review issues</button>}
      <span className="validation-count">{tables.length} tables <i>·</i> {relationships.length} relationships</span>
    </div>
  );
}

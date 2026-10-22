import { Handle, Position } from "@xyflow/react";
import styles from "./TableNode.module.css";

export default function TableNode({ data, selected }) {
  return (
    <article className={`${styles.node} ${selected ? styles.selected : ""}`}>
      <header className={styles.header}>
        <div className={styles.icon}>▦</div>
        <div className={styles.heading}>
          <strong>{data.label}</strong>
          <span>public</span>
        </div>
        <button className={`${styles.editButton} nodrag`} type="button" onClick={data.onEdit} aria-label={`Edit ${data.label}`}>
          ···
        </button>
      </header>
      <div className={styles.columns}>
        {data.columns.map((column) => (
          <div className={styles.column} key={column.id}>
            <Handle id={`target-${column.id}`} type="target" position={Position.Left} />
            <span className={`${styles.key} ${column.primaryKey ? styles.primary : ""}`}>{column.primaryKey ? "◆" : column.unique ? "◇" : ""}</span>
            <span className={styles.name}>{column.name}</span>
            <span className={styles.type}>{column.type}</span>
            <span className={styles.nullability}>{column.nullable ? "NULL" : "NOT NULL"}</span>
            <Handle id={`source-${column.id}`} type="source" position={Position.Right} />
          </div>
        ))}
      </div>
      <footer className={styles.footer}>{data.columns.length} columns</footer>
    </article>
  );
}

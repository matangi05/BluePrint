import { useState } from "react";
import { createRelationship } from "../../../domain/schema.js";
import styles from "../SchemaDesignerDialogs.module.css";

export default function RelationshipDialog({ tables, onSave, onClose }) {
  const [sourceId, setSourceId] = useState(tables[0]?.id ?? "");
  const [targetId, setTargetId] = useState(tables[1]?.id ?? tables[0]?.id ?? "");
  const source = tables.find((table) => table.id === sourceId);
  const target = tables.find((table) => table.id === targetId);
  const sourceColumns = source?.columns ?? [];
  const targetColumns = target?.columns ?? [];
  const initialTarget = tables.find((table) => table.id === (tables[1]?.id ?? tables[0]?.id));
  const [sourceColumnId, setSourceColumnId] = useState(tables[0]?.columns[0]?.id ?? "");
  const [targetColumnId, setTargetColumnId] = useState(initialTarget?.columns.find((column) => column.primaryKey)?.id ?? initialTarget?.columns[0]?.id ?? "");
  const [onDelete, setOnDelete] = useState("NO ACTION");
  const [saveIssues, setSaveIssues] = useState([]);

  function submitRelationship(event) {
    event.preventDefault();
    const sourceColumn = source?.columns.find((column) => column.id === sourceColumnId);
    const targetColumn = target?.columns.find((column) => column.id === targetColumnId);
    if (source && target && sourceColumn && targetColumn) {
      setSaveIssues(onSave(createRelationship(source, sourceColumn, target, targetColumn, onDelete)));
    }
  }

  return (
    <div className={`modal-backdrop ${styles.dialogLayer}`} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="dialog relation-dialog" onSubmit={submitRelationship}>
        <div className="dialog-heading">
          <div><span className="eyebrow">FOREIGN KEY</span><h2>Create relationship</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <p className="dialog-copy">Choose the foreign-key column and the unique column it references.</p>
        <div className="relationship-builder">
          <div className="relationship-side">
            <span className="field-label">From</span>
            <select value={sourceId} onChange={(event) => {
              const nextTable = tables.find((table) => table.id === event.target.value);
              setSourceId(event.target.value);
              setSourceColumnId(nextTable?.columns[0]?.id ?? "");
              setSaveIssues([]);
            }}>{tables.map((table) => <option key={table.id} value={table.id}>{table.name}</option>)}</select>
            <select value={sourceColumnId} onChange={(event) => { setSourceColumnId(event.target.value); setSaveIssues([]); }}>{sourceColumns.map((column) => <option key={column.id} value={column.id}>{column.name} · {column.type}</option>)}</select>
          </div>
          <span className="relationship-arrow">→</span>
          <div className="relationship-side">
            <span className="field-label">References</span>
            <select value={targetId} onChange={(event) => {
              const nextTable = tables.find((table) => table.id === event.target.value);
              setTargetId(event.target.value);
              setTargetColumnId(nextTable?.columns.find((column) => column.primaryKey)?.id ?? nextTable?.columns[0]?.id ?? "");
              setSaveIssues([]);
            }}>{tables.map((table) => <option key={table.id} value={table.id}>{table.name}</option>)}</select>
            <select value={targetColumnId} onChange={(event) => { setTargetColumnId(event.target.value); setSaveIssues([]); }}>{targetColumns.map((column) => <option key={column.id} value={column.id}>{column.name} · {column.type}{column.primaryKey || column.unique ? " · unique" : ""}</option>)}</select>
          </div>
        </div>
        <label className="field-label">On delete
          <select value={onDelete} onChange={(event) => { setOnDelete(event.target.value); setSaveIssues([]); }}>
            {["NO ACTION", "CASCADE", "RESTRICT", "SET NULL"].map((action) => <option key={action}>{action}</option>)}
          </select>
        </label>
        {saveIssues.length > 0 && <div className="save-issues" role="alert" aria-live="polite">
          <strong>Fix these issues before saving</strong>
          {saveIssues.map((issue, index) => <p key={`${issue.rule}-${issue.relationshipId ?? issue.columnId ?? issue.tableId}-${index}`}>{issue.message}</p>)}
        </div>}
        <div className="dialog-actions"><button className="button secondary" type="button" onClick={onClose}>Cancel</button><button className="button primary" type="submit" disabled={!sourceColumnId || !targetColumnId}>Add relationship</button></div>
      </form>
    </div>
  );
}

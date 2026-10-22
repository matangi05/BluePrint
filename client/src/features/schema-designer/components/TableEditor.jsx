import { useState } from "react";
import { COLUMN_TYPES, createId } from "../../../domain/schema.js";
import styles from "../SchemaDesignerDialogs.module.css";

export default function TableEditor({ table, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(() => structuredClone(table));
  const [saveIssues, setSaveIssues] = useState([]);
  const updateDraft = (nextDraft) => {
    setDraft(nextDraft);
    setSaveIssues([]);
  };
  const updateColumn = (id, changes) => updateDraft({
    ...draft,
    columns: draft.columns.map((column) => column.id === id ? { ...column, ...changes } : column),
  });

  function addColumn() {
    updateDraft({
      ...draft,
      columns: [...draft.columns, {
        id: createId(),
        name: `column_${draft.columns.length + 1}`,
        type: "TEXT",
        primaryKey: false,
        unique: false,
        nullable: true,
      }],
    });
  }

  function removeColumn(columnId) {
    updateDraft({ ...draft, columns: draft.columns.filter((column) => column.id !== columnId) });
  }

  function submitTable(event) {
    event.preventDefault();
    setSaveIssues(onSave(draft));
  }

  return (
    <div className={`modal-backdrop ${styles.dialogLayer}`} onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="dialog table-dialog" onSubmit={submitTable}>
        <div className="dialog-heading">
          <div><span className="eyebrow">TABLE SETTINGS</span><h2>Edit table</h2></div>
          <button className="icon-button" type="button" onClick={onClose} aria-label="Close">×</button>
        </div>
        <label className="field-label">Table name
          <input autoFocus value={draft.name} onChange={(event) => updateDraft({ ...draft, name: event.target.value })} required />
        </label>
        <div className="column-editor-heading"><span>Columns</span><button className="text-button" type="button" onClick={addColumn}>+ Add column</button></div>
        <div className="column-editor-list">
          {draft.columns.map((column) => (
            <div className="column-editor-row" key={column.id}>
              <input aria-label="Column name" value={column.name} onChange={(event) => updateColumn(column.id, { name: event.target.value })} required />
              <select aria-label="Column type" value={column.type} onChange={(event) => updateColumn(column.id, { type: event.target.value })}>
                {COLUMN_TYPES.map((type) => <option key={type}>{type}</option>)}
              </select>
              <label className="check-label"><input type="checkbox" checked={Boolean(column.primaryKey)} onChange={(event) => {
                if (event.target.checked) {
                  updateDraft({
                    ...draft,
                    columns: draft.columns.map((item) => item.id === column.id
                      ? { ...item, primaryKey: true, nullable: false }
                      : { ...item, primaryKey: false }),
                  });
                } else {
                  updateColumn(column.id, { primaryKey: false });
                }
              }} /> PK</label>
              <label className="check-label"><input type="checkbox" checked={Boolean(column.unique)} onChange={(event) => updateColumn(column.id, { unique: event.target.checked })} /> Unique</label>
              <label className="check-label"><input type="checkbox" checked={Boolean(column.nullable)} disabled={column.primaryKey} onChange={(event) => updateColumn(column.id, { nullable: event.target.checked })} /> Nullable</label>
              <button className="icon-button remove-column" type="button" disabled={column.primaryKey} onClick={() => removeColumn(column.id)} aria-label={`Remove ${column.name}`}>×</button>
            </div>
          ))}
        </div>
        {saveIssues.length > 0 && <div className="save-issues" role="alert" aria-live="polite">
          <strong>Fix these issues before saving</strong>
          {saveIssues.map((issue, index) => <p key={`${issue.rule}-${issue.relationshipId ?? issue.columnId ?? issue.tableId}-${index}`}>{issue.message}</p>)}
        </div>}
        <div className="dialog-actions table-dialog-actions"><button className="button danger-text" type="button" onClick={() => onDelete(table.id)}>Delete table</button><span /><button className="button secondary" type="button" onClick={onClose}>Cancel</button><button className="button primary" type="submit">Save changes</button></div>
      </form>
    </div>
  );
}

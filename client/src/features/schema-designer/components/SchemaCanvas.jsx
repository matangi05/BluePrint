import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
} from "@xyflow/react";
import InitialFitView from "./InitialFitView.jsx";
import TableNode from "./TableNode.jsx";
import ValidationBar from "./ValidationBar.jsx";
import styles from "../SchemaDesignerWorkspace.module.css";

const nodeTypes = { table: TableNode };

export default function SchemaCanvas({
  activePanel,
  schema,
  nodes,
  edges,
  issues,
  onNodesChange,
  onAddTable,
  onCreateRelationship,
  onReviewIssues,
  onDeleteRelationship,
}) {
  return (
    <section className={`designer ${styles.workspace}`}>
      <div className="designer-toolbar">
        <div className="breadcrumb"><span>Schema designer</span><span className="breadcrumb-slash">/</span><strong>{activePanel === "relationships" ? "Relationships" : "Diagram"}</strong></div>
        <div className="canvas-actions">
          {activePanel === "relationships" ? (
            <button className="button primary small" disabled={schema.tables.length < 2} onClick={onCreateRelationship}>＋ Relationship</button>
          ) : (
            <>
              <span className="canvas-hint">Drag tables to arrange your schema</span>
              <button className="button secondary small" onClick={onAddTable}>＋ Add table</button>
              <button className="button primary small" disabled={schema.tables.length < 2} onClick={onCreateRelationship}>＋ Relationship</button>
            </>
          )}
        </div>
      </div>

      {activePanel === "tables" ? (
        <div className="canvas">
          {schema.tables.length === 0 ? (
            <div className="canvas-empty">
              <div className="empty-illustration"><span>▦</span><i>＋</i></div>
              <h2>Start with your first table</h2>
              <p>Add a table, define its columns, and connect it to the rest of your schema.</p>
              <button className="button primary" onClick={onAddTable}>＋ Create a table</button>
            </div>
          ) : (
            <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} fitView fitViewOptions={{ padding: 0.2 }} minZoom={0.25} maxZoom={1.6} nodesDraggable nodesConnectable={false} proOptions={{ hideAttribution: true }}>
              <InitialFitView />
              <Background color="#dfe6e1" gap={22} size={1} />
              <Controls position="bottom-right" />
              <MiniMap position="bottom-left" pannable zoomable nodeColor="#8fc7a8" maskColor="rgba(244, 247, 245, 0.65)" />
            </ReactFlow>
          )}
        </div>
      ) : (
        <div className="relationships-view">
          <div className="relationships-intro"><div><span className="eyebrow">SCHEMA LINKS</span><h2>Relationships</h2><p>Foreign-key connections between your tables.</p></div><button className="button primary" disabled={schema.tables.length < 2} onClick={onCreateRelationship}>＋ Add relationship</button></div>
          {schema.relationships.length === 0 ? <div className="relationships-empty"><span>⌁</span><h3>No relationships yet</h3><p>Connect a foreign-key column to a primary or unique key.</p></div> : (
            <div className="relationship-list">
              {schema.relationships.map((relationship) => {
                const from = schema.tables.find((table) => table.id === relationship.sourceTableId);
                const to = schema.tables.find((table) => table.id === relationship.targetTableId);
                const fromColumn = from?.columns.find((column) => column.id === relationship.sourceColumnId);
                const toColumn = to?.columns.find((column) => column.id === relationship.targetColumnId);
                return <div className="relationship-row" key={relationship.id}>
                  <div className="relation-table-mark">FK</div>
                  <div className="relation-details"><strong>{from?.name}.{fromColumn?.name} <span>→</span> {to?.name}.{toColumn?.name}</strong><span>ON DELETE {relationship.onDelete ?? "NO ACTION"}</span></div>
                  <span className="relation-type">MANY TO ONE</span>
                  <button className="icon-button" onClick={() => onDeleteRelationship(relationship.id)} aria-label="Delete relationship">×</button>
                </div>;
              })}
            </div>
          )}
        </div>
      )}

      <ValidationBar issues={issues} tables={schema.tables} relationships={schema.relationships} onReview={onReviewIssues} />
    </section>
  );
}

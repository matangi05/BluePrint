const TYPE_ALIASES = {
  "CHARACTER VARYING": "VARCHAR",
  "DOUBLE PRECISION": "DECIMAL",
  "INT": "INTEGER",
  "SERIAL": "INTEGER",
  "TIMESTAMP WITH TIME ZONE": "TIMESTAMPTZ",
  "TIMESTAMP WITHOUT TIME ZONE": "TIMESTAMP",
};

export const COLUMN_TYPES = [
  "UUID",
  "TEXT",
  "VARCHAR",
  "INTEGER",
  "BIGINT",
  "DECIMAL",
  "BOOLEAN",
  "DATE",
  "TIMESTAMP",
  "TIMESTAMPTZ",
  "JSONB",
];

export function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createTable(name, position = { x: 100, y: 100 }) {
  return {
    id: createId(),
    name,
    position,
    columns: [
      { id: createId(), name: "id", type: "UUID", primaryKey: true, unique: false, nullable: false },
    ],
  };
}

export function createEmptySchema(name = "Untitled schema") {
  return { id: createId(), name, tables: [], relationships: [] };
}

export function normalizeType(type) {
  const normalized = String(type ?? "").trim().toUpperCase();
  return TYPE_ALIASES[normalized] ?? normalized;
}

export function validateSchema(schema) {
  const issues = [];
  const tables = Array.isArray(schema?.tables) ? schema.tables : [];
  const relationships = Array.isArray(schema?.relationships) ? schema.relationships : [];
  const tableIds = new Set(tables.map((table) => table.id));
  const tableNames = new Map();

  for (const table of tables) {
    const tableKey = String(table.name ?? "").toLowerCase();
    if (tableNames.has(tableKey)) {
      issues.push({
        rule: "duplicate-table",
        severity: "error",
        message: `Table name "${table.name}" is used more than once.`,
        tableId: table.id,
      });
    } else {
      tableNames.set(tableKey, table.id);
    }

    const columnNames = new Set();
    for (const column of table.columns ?? []) {
      const columnKey = String(column.name ?? "").toLowerCase();
      if (columnNames.has(columnKey)) {
        issues.push({
          rule: "duplicate-column",
          severity: "error",
          message: `Column "${column.name}" appears more than once in ${table.name}.`,
          tableId: table.id,
          columnId: column.id,
        });
      }
      columnNames.add(columnKey);

      if (!COLUMN_TYPES.includes(normalizeType(column.type))) {
        issues.push({
          rule: "incompatible-types",
          severity: "error",
          message: `Column "${table.name}.${column.name}" uses an unsupported PostgreSQL type.`,
          tableId: table.id,
          columnId: column.id,
        });
      }

      if (column.primaryKey && column.nullable) {
        issues.push({
          rule: "nullable-constraint",
          severity: "error",
          message: `Primary key "${table.name}.${column.name}" cannot be nullable.`,
          tableId: table.id,
          columnId: column.id,
        });
      }
    }
  }

  for (const relationship of relationships) {
    const source = tables.find((table) => table.id === relationship.sourceTableId);
    const target = tables.find((table) => table.id === relationship.targetTableId);
    const sourceColumn = source?.columns?.find((column) => column.id === relationship.sourceColumnId);
    const targetColumn = target?.columns?.find((column) => column.id === relationship.targetColumnId);

    if (!tableIds.has(relationship.sourceTableId) || !tableIds.has(relationship.targetTableId) || !sourceColumn || !targetColumn) {
      issues.push({
        rule: "missing-reference",
        severity: "error",
        message: "A relationship points to a missing table or column.",
        relationshipId: relationship.id,
      });
      continue;
    }

    if (normalizeType(sourceColumn.type) !== normalizeType(targetColumn.type)) {
      issues.push({
        rule: "incompatible-types",
        severity: "error",
        message: `${source.name}.${sourceColumn.name} and ${target.name}.${targetColumn.name} have incompatible types.`,
        tableId: source.id,
        columnId: sourceColumn.id,
        relationshipId: relationship.id,
      });
    }

    if (!targetColumn.primaryKey && !targetColumn.unique) {
      issues.push({
        rule: "non-unique-reference",
        severity: "error",
        message: `${target.name}.${targetColumn.name} must be a primary key or unique to be referenced.`,
        tableId: target.id,
        columnId: targetColumn.id,
        relationshipId: relationship.id,
      });
    }

    if (relationship.onDelete === "SET NULL" && !sourceColumn.nullable) {
      issues.push({
        rule: "nullable-constraint",
        severity: "error",
        message: `The foreign-key column ${source.name}.${sourceColumn.name} must be nullable when ON DELETE SET NULL is used.`,
        tableId: source.id,
        columnId: sourceColumn.id,
        relationshipId: relationship.id,
      });
    }
  }

  return issues;
}

export function validateTableUpdate(schema, updatedTable) {
  const candidate = {
    ...schema,
    tables: schema.tables.map((table) => table.id === updatedTable.id ? updatedTable : table),
  };
  const relatedIds = new Set(candidate.relationships
    .filter((relationship) => relationship.sourceTableId === updatedTable.id || relationship.targetTableId === updatedTable.id)
    .map((relationship) => relationship.id));

  return validateSchema(candidate).filter((issue) => (
    issue.tableId === updatedTable.id
    || updatedTable.columns.some((column) => column.id === issue.columnId)
    || relatedIds.has(issue.relationshipId)
  ));
}

export function deleteTable(schema, tableId, { cascade = false } = {}) {
  const table = schema.tables.find((item) => item.id === tableId);
  if (!table) return { schema, deleted: false, relationshipsRemoved: 0 };

  const dependentRelationships = schema.relationships.filter(
    (relationship) => relationship.sourceTableId === tableId || relationship.targetTableId === tableId,
  );
  if (dependentRelationships.length > 0 && !cascade) {
    return { schema, deleted: false, relationshipsRemoved: dependentRelationships.length };
  }

  return {
    schema: {
      ...schema,
      tables: schema.tables.filter((item) => item.id !== tableId),
      relationships: schema.relationships.filter(
        (relationship) => relationship.sourceTableId !== tableId && relationship.targetTableId !== tableId,
      ),
    },
    deleted: true,
    relationshipsRemoved: dependentRelationships.length,
  };
}

function quoteIdentifier(identifier) {
  return `"${String(identifier).replaceAll('"', '""')}"`;
}

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

export function generatePostgresSql(schema) {
  const tables = [...(schema.tables ?? [])].sort((a, b) => compareText(a.name, b.name));
  const statements = tables.map((table) => {
    const columns = (table.columns ?? []).map((column) => {
      const type = normalizeType(column.type);
      if (!COLUMN_TYPES.includes(type)) {
        throw new Error(`Unsupported PostgreSQL type "${column.type}" in ${table.name}.${column.name}.`);
      }
      const pieces = [`  ${quoteIdentifier(column.name)} ${type}`];
      if (!column.nullable || column.primaryKey) pieces.push("NOT NULL");
      if (column.unique && !column.primaryKey) pieces.push("UNIQUE");
      return pieces.join(" ");
    });
    const primaryKeyColumns = (table.columns ?? []).filter((column) => column.primaryKey);
    const primaryKey = primaryKeyColumns.length
      ? [`  PRIMARY KEY (${primaryKeyColumns.map((column) => quoteIdentifier(column.name)).join(", ")})`]
      : [];
    const foreignKeys = (schema.relationships ?? [])
      .filter((relationship) => relationship.sourceTableId === table.id)
      .map((relationship) => {
        const target = schema.tables.find((item) => item.id === relationship.targetTableId);
        const sourceColumn = table.columns.find((item) => item.id === relationship.sourceColumnId);
        const targetColumn = target?.columns.find((item) => item.id === relationship.targetColumnId);
        if (!target || !sourceColumn || !targetColumn) return null;
        const action = ["CASCADE", "RESTRICT", "SET NULL", "NO ACTION"].includes(relationship.onDelete)
          ? relationship.onDelete
          : "NO ACTION";
        return `  FOREIGN KEY (${quoteIdentifier(sourceColumn.name)}) REFERENCES ${quoteIdentifier(target.name)} (${quoteIdentifier(targetColumn.name)}) ON DELETE ${action}`;
      })
      .filter(Boolean)
      .sort(compareText);
    return `CREATE TABLE ${quoteIdentifier(table.name)} (\n${[...columns, ...primaryKey, ...foreignKeys].join(",\n")}\n);`;
  });

  return statements.length ? `${statements.join("\n\n")}\n` : "";
}

export function createRelationship(sourceTable, sourceColumn, targetTable, targetColumn, onDelete = "NO ACTION") {
  return {
    id: createId(),
    sourceTableId: sourceTable.id,
    sourceColumnId: sourceColumn.id,
    targetTableId: targetTable.id,
    targetColumnId: targetColumn.id,
    onDelete,
  };
}

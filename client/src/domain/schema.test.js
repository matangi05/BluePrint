import assert from "node:assert/strict";
import test from "node:test";
import {
  createEmptySchema,
  createTable,
  deleteTable,
  generatePostgresSql,
  validateSchema,
  validateTableUpdate,
} from "./schema.js";

function fixture() {
  const users = createTable("users");
  const posts = createTable("posts");
  const userId = users.columns[0];
  const authorId = { id: "author-id", name: "author_id", type: "UUID", primaryKey: false, unique: false, nullable: false };
  posts.columns.push(authorId);
  const schema = {
    ...createEmptySchema("Demo"),
    tables: [users, posts],
    relationships: [{
      id: "posts-author",
      sourceTableId: posts.id,
      sourceColumnId: authorId.id,
      targetTableId: users.id,
      targetColumnId: userId.id,
      onDelete: "CASCADE",
    }],
  };
  return { schema, users, posts, userId, authorId };
}

test("new schema starts with no tables or relationships", () => {
  const schema = createEmptySchema();
  assert.deepEqual(schema.tables, []);
  assert.deepEqual(schema.relationships, []);
  assert.ok(schema.id);
});

test("new table includes a non-null UUID primary key", () => {
  const table = createTable("users");
  assert.equal(table.columns[0].name, "id");
  assert.equal(table.columns[0].type, "UUID");
  assert.equal(table.columns[0].primaryKey, true);
  assert.equal(table.columns[0].nullable, false);
});

test("valid schema has no issues", () => {
  assert.deepEqual(validateSchema(fixture().schema), []);
});

test("table identifiers are unique case-insensitively", () => {
  const { schema } = fixture();
  schema.tables[1].name = "USERS";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "duplicate-table"));
});

test("column identifiers are unique within a table case-insensitively", () => {
  const { schema, posts, authorId } = fixture();
  posts.columns.push({ ...authorId, id: "duplicate", name: "AUTHOR_ID" });
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "duplicate-column"));
});

test("relationship requires existing source table", () => {
  const { schema } = fixture();
  schema.relationships[0].sourceTableId = "missing";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "missing-reference"));
});

test("relationship requires existing target table", () => {
  const { schema } = fixture();
  schema.relationships[0].targetTableId = "missing";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "missing-reference"));
});

test("relationship requires existing source column", () => {
  const { schema } = fixture();
  schema.relationships[0].sourceColumnId = "missing";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "missing-reference"));
});

test("relationship requires existing target column", () => {
  const { schema } = fixture();
  schema.relationships[0].targetColumnId = "missing";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "missing-reference"));
});

test("foreign key types must match", () => {
  const { schema, authorId } = fixture();
  authorId.type = "INTEGER";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "incompatible-types"));
});

test("table updates report foreign-key type issues before saving", () => {
  const { schema, posts, authorId } = fixture();
  const updatedTable = {
    ...posts,
    columns: posts.columns.map((column) => column.id === authorId.id ? { ...column, type: "TEXT" } : column),
  };
  const issues = validateTableUpdate(schema, updatedTable);
  assert.equal(issues.length, 1);
  assert.equal(issues[0].rule, "incompatible-types");
  assert.match(issues[0].message, /posts\.author_id and users\.id have incompatible types/);
});

test("table updates allow fixes to previously invalid foreign-key types", () => {
  const { schema, posts, authorId } = fixture();
  authorId.type = "TEXT";
  const updatedTable = {
    ...posts,
    columns: posts.columns.map((column) => column.id === authorId.id ? { ...column, type: "UUID" } : column),
  };
  assert.deepEqual(validateTableUpdate(schema, updatedTable), []);
});

test("unsupported column types are rejected by validation and SQL generation", () => {
  const { schema, posts } = fixture();
  posts.columns[1].type = "TEXT; DROP TABLE users";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "incompatible-types"));
  assert.throws(() => generatePostgresSql(schema), /Unsupported PostgreSQL type/);
});

test("foreign key target must be primary or unique", () => {
  const { schema, userId } = fixture();
  userId.primaryKey = false;
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "non-unique-reference"));
});

test("nullable primary keys are invalid", () => {
  const { schema, userId } = fixture();
  userId.nullable = true;
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "nullable-constraint"));
});

test("ON DELETE SET NULL requires a nullable foreign-key column", () => {
  const { schema } = fixture();
  schema.relationships[0].onDelete = "SET NULL";
  assert.ok(validateSchema(schema).some((issue) => issue.rule === "nullable-constraint" && issue.relationshipId === "posts-author"));
});

test("table deletion reports dependent relationships without modifying schema", () => {
  const { schema, users } = fixture();
  const result = deleteTable(schema, users.id);
  assert.equal(result.deleted, false);
  assert.equal(result.relationshipsRemoved, 1);
  assert.equal(schema.tables.length, 2);
});

test("cascade deletion removes dependent relationships safely", () => {
  const { schema, users } = fixture();
  const result = deleteTable(schema, users.id, { cascade: true });
  assert.equal(result.deleted, true);
  assert.equal(result.relationshipsRemoved, 1);
  assert.equal(result.schema.tables.some((table) => table.id === users.id), false);
  assert.equal(result.schema.relationships.length, 0);
});

test("deleting a table without dependencies succeeds without cascade", () => {
  const { schema, posts } = fixture();
  schema.relationships = [];
  const result = deleteTable(schema, posts.id);
  assert.equal(result.deleted, true);
  assert.equal(result.schema.tables.length, 1);
});

test("deleting a missing table is a no-op", () => {
  const { schema } = fixture();
  assert.equal(deleteTable(schema, "missing").deleted, false);
});

test("SQL output sorts tables deterministically", () => {
  const { schema } = fixture();
  const first = generatePostgresSql(schema);
  assert.ok(first.indexOf('"posts"') < first.indexOf('"users"'));
  assert.equal(generatePostgresSql(schema), first);
});

test("SQL includes primary keys and not-null constraints", () => {
  const { schema } = fixture();
  const sql = generatePostgresSql(schema);
  assert.match(sql, /"id" UUID NOT NULL/);
  assert.match(sql, /PRIMARY KEY \("id"\)/);
  assert.match(sql, /"author_id" UUID NOT NULL/);
});

test("SQL supports deterministic composite primary keys", () => {
  const { schema, posts } = fixture();
  posts.columns[1].primaryKey = true;
  assert.match(generatePostgresSql(schema), /PRIMARY KEY \("id", "author_id"\)/);
});

test("SQL includes foreign key and delete action", () => {
  const { schema } = fixture();
  assert.match(generatePostgresSql(schema), /FOREIGN KEY \("author_id"\) REFERENCES "users" \("id"\) ON DELETE CASCADE/);
});

test("SQL escaping protects quoted identifiers", () => {
  const { schema, users } = fixture();
  users.name = 'odd"name';
  assert.match(generatePostgresSql(schema), /"odd""name"/);
});

test("SQL is empty for a schema with no tables", () => {
  assert.equal(generatePostgresSql(createEmptySchema()), "");
});

test("relationship SQL is omitted when its reference is broken", () => {
  const { schema } = fixture();
  schema.relationships[0].targetTableId = "missing";
  assert.doesNotMatch(generatePostgresSql(schema), /FOREIGN KEY/);
});

test("unique columns are emitted as unique constraints", () => {
  const { schema, posts } = fixture();
  posts.columns.push({ id: "slug", name: "slug", type: "TEXT", unique: true, nullable: false });
  assert.match(generatePostgresSql(schema), /"slug" TEXT NOT NULL UNIQUE/);
});

test("nullable non-key columns remain nullable in SQL", () => {
  const { schema, posts } = fixture();
  posts.columns.push({ id: "body", name: "body", type: "TEXT", nullable: true });
  assert.match(generatePostgresSql(schema), /"body" TEXT/);
  assert.doesNotMatch(generatePostgresSql(schema), /"body" TEXT NOT NULL/);
});

test("invalid delete action falls back to no action in SQL", () => {
  const { schema } = fixture();
  schema.relationships[0].onDelete = "DROP TABLE";
  assert.match(generatePostgresSql(schema), /ON DELETE NO ACTION/);
});

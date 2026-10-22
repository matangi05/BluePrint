import assert from "node:assert/strict";
import test from "node:test";
import { isValidSchemaProjectPayload } from "./schemaProject.validation.js";

const validSchema = {
  id: "project-1",
  name: "Example",
  tables: [],
  relationships: [],
};

test("accepts a matching schema project payload", () => {
  assert.equal(isValidSchemaProjectPayload("project-1", "Example", validSchema), true);
});

test("rejects an empty project id", () => {
  assert.equal(isValidSchemaProjectPayload("", "Example", validSchema), false);
});

test("rejects an id that does not match the schema", () => {
  assert.equal(isValidSchemaProjectPayload("other-id", "Example", validSchema), false);
});

test("rejects a name that does not match the schema", () => {
  assert.equal(isValidSchemaProjectPayload("project-1", "Other", validSchema), false);
});

test("rejects blank names", () => {
  assert.equal(isValidSchemaProjectPayload("project-1", "  ", { ...validSchema, name: "  " }), false);
});

test("rejects schema payloads without table and relationship arrays", () => {
  assert.equal(isValidSchemaProjectPayload("project-1", "Example", { id: "project-1", name: "Example" }), false);
});

test("rejects oversized project names", () => {
  const name = "x".repeat(121);
  assert.equal(isValidSchemaProjectPayload("project-1", name, { ...validSchema, name }), false);
});

test("rejects non-object schema documents", () => {
  assert.equal(isValidSchemaProjectPayload("project-1", "Example", null), false);
});

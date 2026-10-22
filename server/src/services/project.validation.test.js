import test from "node:test";
import assert from "node:assert/strict";
import { isValidDescription, isValidName } from "./project.validation.js";

test("project and workspace names must be non-empty and within the limit", () => {
  assert.equal(isValidName("My project"), true);
  assert.equal(isValidName("   "), false);
  assert.equal(isValidName("x".repeat(121)), false);
});

test("descriptions may be blank but are length-limited strings", () => {
  assert.equal(isValidDescription(""), true);
  assert.equal(isValidDescription("A schema for billing."), true);
  assert.equal(isValidDescription("x".repeat(2001)), false);
  assert.equal(isValidDescription(12), false);
  assert.equal(isValidDescription(undefined), true);
});

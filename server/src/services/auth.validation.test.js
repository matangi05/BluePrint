import test from "node:test";
import assert from "node:assert/strict";
import { isValidCredentials } from "./auth.validation.js";

test("accepts valid username and password credentials", () => {
  assert.equal(isValidCredentials("schema_builder", "correct-horse-42"), true);
});

test("requires usernames between 3 and 32 supported characters", () => {
  assert.equal(isValidCredentials("ab", "correct-horse-42"), false);
  assert.equal(isValidCredentials("a".repeat(33), "correct-horse-42"), false);
  assert.equal(isValidCredentials("bad name", "correct-horse-42"), false);
});

test("requires a password of at least 8 characters", () => {
  assert.equal(isValidCredentials("builder", "short"), false);
});

test("rejects passwords longer than bcrypt's supported byte length", () => {
  assert.equal(isValidCredentials("builder", "é".repeat(37)), false);
});

test("rejects missing and non-string credentials", () => {
  assert.equal(isValidCredentials(null, "correct-horse-42"), false);
  assert.equal(isValidCredentials("builder", undefined), false);
});

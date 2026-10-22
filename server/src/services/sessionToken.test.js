import test from "node:test";
import assert from "node:assert/strict";
import { createSessionToken, hashSessionToken } from "./sessionToken.js";

test("session tokens are cryptographically random 256-bit values", () => {
  const first = createSessionToken();
  const second = createSessionToken();

  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
});

test("session token hashes are stable and do not expose the original token", () => {
  const token = createSessionToken();
  const hash = hashSessionToken(token);

  assert.equal(hash, hashSessionToken(token));
  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.notEqual(hash, token);
});

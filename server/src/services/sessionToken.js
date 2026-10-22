import { createHash, randomBytes } from "node:crypto";

export const AUTH_COOKIE_NAME = "blueprint_session";
export const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export function createSessionToken() {
  return randomBytes(32).toString("hex");
}

export function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

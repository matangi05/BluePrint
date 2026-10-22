import prisma from "../config/database.js";
import { AUTH_COOKIE_NAME, createSessionToken, hashSessionToken, SESSION_LIFETIME_MS } from "./sessionToken.js";

export { AUTH_COOKIE_NAME, hashSessionToken };

export async function createSession(userId) {
  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  await prisma.session.create({
    data: { tokenHash: hashSessionToken(token), userId, expiresAt },
  });
  return { token, expiresAt };
}

export async function revokeSession(token) {
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
}

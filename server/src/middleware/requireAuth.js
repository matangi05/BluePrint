import { AUTH_COOKIE_NAME, hashSessionToken } from "../services/session.js";
import prisma from "../config/database.js";

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: "Authentication is required." });
    return;
  }

  try {
    const session = await prisma.session.findUnique({
      where: { tokenHash: hashSessionToken(token) },
      select: { userId: true, expiresAt: true },
    });
    if (!session || session.expiresAt <= new Date()) {
      res.clearCookie(AUTH_COOKIE_NAME, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
      res.status(401).json({ error: "Authentication is required." });
      return;
    }
    req.userId = session.userId;
    next();
  } catch (error) {
    console.error("Could not verify the session:", error);
    res.status(500).json({ error: "Could not verify the session." });
  }
}

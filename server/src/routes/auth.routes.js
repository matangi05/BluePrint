import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../config/database.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { isValidCredentials } from "../services/auth.validation.js";
import { AUTH_COOKIE_NAME, createSession, revokeSession } from "../services/session.js";

const router = Router();

async function setSessionCookie(res, user) {
  const session = await createSession(user.id);
  res.cookie(AUTH_COOKIE_NAME, session.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: session.expiresAt.getTime() - Date.now(),
  });
}

router.post("/register", async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!isValidCredentials(username, password)) {
    res.status(400).json({ error: "Use a 3–32 character username (letters, numbers, or underscores) and a password of at least 8 characters." });
    return;
  }

  try {
    const normalizedUsername = username.toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({ data: { username: normalizedUsername, passwordHash } });
    await setSessionCookie(res, user);
    res.status(201).json({ user: { id: user.id, username: user.username } });
  } catch (error) {
    if (error?.code === "P2002") {
      res.status(409).json({ error: "That username is already taken." });
      return;
    }
    console.error("Could not register user:", error);
    res.status(500).json({ error: "Could not create the account." });
  }
});

router.post("/login", async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!isValidCredentials(username, password)) {
    res.status(400).json({ error: "Enter a valid username and password." });
    return;
  }

  try {
    const user = await prisma.user.findUnique({ where: { username: username.toLowerCase() } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      res.status(401).json({ error: "Incorrect username or password." });
      return;
    }
    await setSessionCookie(res, user);
    res.status(200).json({ user: { id: user.id, username: user.username } });
  } catch (error) {
    console.error("Could not log in user:", error);
    res.status(500).json({ error: "Could not sign in." });
  }
});

router.post("/logout", async (req, res) => {
  try {
    await revokeSession(req.cookies?.[AUTH_COOKIE_NAME]);
    res.clearCookie(AUTH_COOKIE_NAME, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
    });
    res.status(204).end();
  } catch (error) {
    console.error("Could not end the session:", error);
    res.status(500).json({ error: "Could not sign out." });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: { id: true, username: true },
    });
    if (!user?.username) {
      res.status(401).json({ error: "Authentication is required." });
      return;
    }
    res.status(200).json({ user });
  } catch (error) {
    console.error("Could not load current user:", error);
    res.status(500).json({ error: "Could not load the current user." });
  }
});

export default router;

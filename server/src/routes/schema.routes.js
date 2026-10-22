import { Router } from "express";
import prisma from "../config/database.js";
import { isValidSchemaProjectPayload } from "../services/schemaProject.validation.js";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const projects = await prisma.schemaProject.findMany({ orderBy: { updatedAt: "desc" } });
    res.status(200).json({
      projects: projects.map(({ id, name, schema, createdAt, updatedAt }) => ({ id, name, schema, createdAt, updatedAt })),
    });
  } catch (error) {
    console.error("Could not load schema projects:", error);
    res.status(500).json({ error: "Could not load schema projects." });
  }
});

router.put("/:id", async (req, res) => {
  const { id } = req.params;
  const { name, schema } = req.body ?? {};

  if (!isValidSchemaProjectPayload(id, name, schema)) {
    res.status(400).json({ error: "A matching schema id, name, tables, and relationships are required." });
    return;
  }

  try {
    const project = await prisma.schemaProject.upsert({
      where: { id },
      create: { id, name: name.trim(), schema },
      update: { name: name.trim(), schema },
    });
    res.status(200).json({ project });
  } catch (error) {
    console.error("Could not save schema project:", error);
    res.status(500).json({ error: "Could not save schema project." });
  }
});

router.delete("/:id", async (req, res) => {
  const { id } = req.params;
  if (typeof id !== "string" || id.length < 1 || id.length > 100) {
    res.status(400).json({ error: "A valid schema id is required." });
    return;
  }

  try {
    await prisma.schemaProject.deleteMany({ where: { id } });
    res.status(204).end();
  } catch (error) {
    console.error("Could not delete schema project:", error);
    res.status(500).json({ error: "Could not delete schema project." });
  }
});

export default router;

import { Router } from "express";
import prisma from "../config/database.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { isValidDescription, isValidName } from "../services/project.validation.js";
import { isValidSchemaProjectPayload } from "../services/schemaProject.validation.js";

const router = Router();
router.use(requireAuth);

function workspaceData(workspace) {
  if (!workspace || !isValidSchemaProjectPayload(workspace.id, workspace.name, workspace.schema)) return null;
  if (!isValidDescription(workspace.description)) return null;
  return {
    id: workspace.id,
    name: workspace.name.trim(),
    description: workspace.description?.trim() ?? "",
    schema: workspace.schema,
  };
}

router.get("/", async (req, res) => {
  try {
    const projects = await prisma.project.findMany({
      where: { userId: req.userId },
      orderBy: { updatedAt: "desc" },
      include: { workspaces: { orderBy: { updatedAt: "desc" } } },
    });
    res.status(200).json({ projects });
  } catch (error) {
    console.error("Could not load projects:", error);
    res.status(500).json({ error: "Could not load projects." });
  }
});

router.post("/", async (req, res) => {
  const { name, workspace } = req.body ?? {};
  const { description } = req.body ?? {};
  const validWorkspace = workspace === undefined ? null : workspaceData(workspace);
  if (!isValidName(name) || !isValidDescription(description) || (workspace !== undefined && !validWorkspace)) {
    res.status(400).json({ error: "A valid project name and description are required." });
    return;
  }
  try {
    const project = await prisma.project.create({
      data: {
        name: name.trim(),
        description: description?.trim() ?? "",
        userId: req.userId,
        ...(validWorkspace ? { workspaces: { create: validWorkspace } } : {}),
      },
      include: { workspaces: true },
    });
    res.status(201).json({ project });
  } catch (error) {
    console.error("Could not create project:", error);
    res.status(500).json({ error: "Could not create project." });
  }
});

router.patch("/:projectId", async (req, res) => {
  const { projectId } = req.params;
  const { name, description } = req.body ?? {};
  if (!isValidName(name) || !isValidDescription(description)) {
    res.status(400).json({ error: "A valid project name and description are required." });
    return;
  }
  try {
    const result = await prisma.project.updateMany({
      where: { id: projectId, userId: req.userId },
      data: { name: name.trim(), description: description?.trim() ?? "" },
    });
    if (!result.count) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { workspaces: { orderBy: { updatedAt: "desc" } } },
    });
    res.status(200).json({ project });
  } catch (error) {
    console.error("Could not rename project:", error);
    res.status(500).json({ error: "Could not rename project." });
  }
});

router.patch("/:projectId/workspaces/:workspaceId", async (req, res) => {
  const { projectId, workspaceId } = req.params;
  const { name, description } = req.body ?? {};
  if (!isValidName(name) || !isValidDescription(description)) {
    res.status(400).json({ error: "A valid workspace name and description are required." });
    return;
  }
  try {
    const workspace = await prisma.workspace.findFirst({
      where: { id: workspaceId, projectId, project: { userId: req.userId } },
      select: { schema: true },
    });
    if (!workspace) {
      res.status(404).json({ error: "Workspace not found." });
      return;
    }
    const schema = workspace.schema;
    if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
      res.status(500).json({ error: "Workspace schema data is invalid." });
      return;
    }
    const updated = await prisma.workspace.update({
      where: { id: workspaceId },
      data: {
        name: name.trim(),
        description: description?.trim() ?? "",
        schema: { ...schema, name: name.trim() },
      },
    });
    res.status(200).json({ workspace: updated });
  } catch (error) {
    console.error("Could not update workspace details:", error);
    res.status(500).json({ error: "Could not update workspace details." });
  }
});

router.delete("/:projectId", async (req, res) => {
  try {
    const result = await prisma.project.deleteMany({ where: { id: req.params.projectId, userId: req.userId } });
    if (!result.count) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    res.status(204).end();
  } catch (error) {
    console.error("Could not delete project:", error);
    res.status(500).json({ error: "Could not delete project." });
  }
});

router.post("/:projectId/workspaces", async (req, res) => {
  const { workspace } = req.body ?? {};
  const validWorkspace = workspaceData(workspace);
  if (!validWorkspace) {
    res.status(400).json({ error: "A valid workspace is required." });
    return;
  }
  try {
    const project = await prisma.project.findFirst({ where: { id: req.params.projectId, userId: req.userId } });
    if (!project) {
      res.status(404).json({ error: "Project not found." });
      return;
    }
    const created = await prisma.workspace.create({ data: { ...validWorkspace, projectId: project.id } });
    res.status(201).json({ workspace: created });
  } catch (error) {
    if (error?.code === "P2002") {
      res.status(409).json({ error: "A workspace with that id already exists." });
      return;
    }
    console.error("Could not create workspace:", error);
    res.status(500).json({ error: "Could not create workspace." });
  }
});

router.put("/workspaces/:workspaceId", async (req, res) => {
  const { workspace } = req.body ?? {};
  const validWorkspace = workspaceData(workspace);
  if (!validWorkspace || validWorkspace.id !== req.params.workspaceId) {
    res.status(400).json({ error: "A valid matching workspace is required." });
    return;
  }
  try {
    const result = await prisma.workspace.updateMany({
      where: { id: req.params.workspaceId, project: { userId: req.userId } },
      data: {
        name: validWorkspace.name,
        description: validWorkspace.description,
        schema: validWorkspace.schema,
      },
    });
    if (!result.count) {
      res.status(404).json({ error: "Workspace not found." });
      return;
    }
    res.status(200).json({ workspace: validWorkspace });
  } catch (error) {
    console.error("Could not save workspace:", error);
    res.status(500).json({ error: "Could not save workspace." });
  }
});

router.delete("/workspaces/:workspaceId", async (req, res) => {
  try {
    const result = await prisma.workspace.deleteMany({
      where: { id: req.params.workspaceId, project: { userId: req.userId } },
    });
    if (!result.count) {
      res.status(404).json({ error: "Workspace not found." });
      return;
    }
    res.status(204).end();
  } catch (error) {
    console.error("Could not delete workspace:", error);
    res.status(500).json({ error: "Could not delete workspace." });
  }
});

export default router;

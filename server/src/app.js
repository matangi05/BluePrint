import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.routes.js";
import databaseRoutes from "./routes/database.routes.js";
import schemaRoutes from "./routes/schema.routes.js";

const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGINS ?? "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: "1mb" }));

// Health check
app.use("/api/health", healthRoutes);
app.use("/api/database", databaseRoutes);
app.use("/api/schemas", schemaRoutes);

export default app;
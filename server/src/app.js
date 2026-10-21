import express from "express";
import cors from "cors";

import healthRoutes from "./routes/health.routes.js";
import databaseRoutes from "./routes/database.routes.js";

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.use("/api/health", healthRoutes);
app.use("/api/database", databaseRoutes);

export default app;
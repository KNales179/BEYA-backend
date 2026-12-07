import { Router } from "express";

import { getDatabaseStatus } from "../config/database.js";

export const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  const databaseStatus = getDatabaseStatus();
  const healthy = databaseStatus === "connected";

  response.status(healthy ? 200 : 503).json({
    success: healthy,
    service: "teacher-assistant-api",
    status: healthy ? "healthy" : "unhealthy",
    database: databaseStatus,
    timestamp: new Date().toISOString(),
  });
});
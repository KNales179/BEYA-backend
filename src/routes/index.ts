import { Router } from "express";

import { authRouter } from "../modules/auth/auth.routes.js";
import { teacherProfileRouter } from "../modules/teacher-profiles/teacherProfile.routes.js";
import { healthRouter } from "./health.routes.js";
import { workspaceRouter } from "../modules/workspace/workspace.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/teacher-profile", teacherProfileRouter);
apiRouter.use("/workspace", workspaceRouter);
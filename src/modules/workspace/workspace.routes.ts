import { Router, type RequestHandler } from "express";
import { Types } from "mongoose";
import { z } from "zod";

import { WorkspaceModel } from "./workspace.model.js";
import { authenticate } from "../../middlewares/authenticate.js";
import { AppError } from "../../shared/errors/AppError.js";

// Sync (Plan/02 §5): the app keeps its own copy and sends the whole workspace after changes. Every
// query is limited to the signed-in teacher's own document.

export const workspaceRouter = Router();
workspaceRouter.use(authenticate);

/** Just enough to be sure it is a BEYA workspace; the app owns the rest of the shape. */
const workspaceShape = z
  .object({
    teacher: z.object({ firstName: z.string(), lastName: z.string() }).passthrough(),
    schoolYear: z.object({ periods: z.array(z.unknown()) }).passthrough(),
    sections: z.array(z.unknown()),
    learners: z.array(z.unknown()),
    classes: z.array(z.unknown()),
    tasks: z.array(z.unknown()),
    scores: z.record(z.string(), z.unknown()),
    attendance: z.record(z.string(), z.unknown()),
  })
  .passthrough();

const saveSchema = z.object({ revision: z.number().int().min(0), data: workspaceShape });

const getWorkspace: RequestHandler = async (request, response, next) => {
  try {
    const doc = await WorkspaceModel.findOne({ userId: new Types.ObjectId(request.auth!.userId) }).lean();
    response.status(200).json({ success: true, data: doc ? { revision: doc.revision, workspace: doc.data, updatedAt: doc.updatedAt } : { revision: 0, workspace: null } });
  } catch (error) {
    next(error);
  }
};

/** Saves when the app's copy is the latest (its revision matches); otherwise answers 409 with the latest. */
const saveWorkspace: RequestHandler = async (request, response, next) => {
  try {
    const parsed = saveSchema.safeParse(request.body);
    if (!parsed.success) throw new AppError("That isn't a BEYA workspace.", 400, "VALIDATION_ERROR", parsed.error.flatten());
    const userId = new Types.ObjectId(request.auth!.userId);
    const { revision, data } = parsed.data;
    const saved =
      revision === 0
        ? await WorkspaceModel.create({ userId, revision: 1, data }).catch((error: { code?: number }) => {
            if (error.code === 11000) return null;
            throw error;
          })
        : await WorkspaceModel.findOneAndUpdate({ userId, revision }, { $set: { data, revision: revision + 1 } }, { returnDocument: "after" });
    if (!saved) {
      const latest = await WorkspaceModel.findOne({ userId }).lean();
      response.status(409).json({
        success: false,
        error: { code: "WORKSPACE_CHANGED", message: "This workspace was changed on another device." },
        data: { revision: latest?.revision ?? 0, workspace: latest?.data ?? null },
      });
      return;
    }
    response.status(200).json({ success: true, data: { revision: saved.revision, updatedAt: saved.updatedAt } });
  } catch (error) {
    next(error);
  }
};

workspaceRouter.get("/", getWorkspace);
workspaceRouter.put("/", saveWorkspace);

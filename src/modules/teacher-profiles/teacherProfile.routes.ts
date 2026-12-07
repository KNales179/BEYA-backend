import { Router } from "express";

import {
  getMyTeacherProfile,
  updateMyTeacherProfile,
} from "./teacherProfile.controller.js";
import { authenticate } from "../../middlewares/authenticate.js";

export const teacherProfileRouter = Router();

teacherProfileRouter.use(authenticate);

teacherProfileRouter.get("/", getMyTeacherProfile);
teacherProfileRouter.patch("/", updateMyTeacherProfile);
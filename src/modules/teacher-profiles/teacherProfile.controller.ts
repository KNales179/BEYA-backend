import type { RequestHandler } from "express";

import {
  getTeacherProfile,
  updateTeacherProfile,
} from "./teacherProfile.service.js";
import { updateTeacherProfileSchema } from "./teacherProfile.validation.js";
import { AppError } from "../../shared/errors/AppError.js";

function requireUserId(
  request: Parameters<RequestHandler>[0],
): string {
  if (!request.auth) {
    throw new AppError(
      "Authentication is required.",
      401,
      "AUTHENTICATION_REQUIRED",
    );
  }

  return request.auth.userId;
}

export const getMyTeacherProfile: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const profile = await getTeacherProfile(
      requireUserId(request),
    );

    response.status(200).json({
      success: true,
      data: {
        profile,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateMyTeacherProfile: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const parsed = updateTeacherProfileSchema.safeParse(
      request.body,
    );

    if (!parsed.success) {
      throw new AppError(
        "The teacher profile information is invalid.",
        400,
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const profile = await updateTeacherProfile(
      requireUserId(request),
      parsed.data,
    );

    response.status(200).json({
      success: true,
      message: "Teacher profile updated successfully.",
      data: {
        profile,
      },
    });
  } catch (error) {
    next(error);
  }
};
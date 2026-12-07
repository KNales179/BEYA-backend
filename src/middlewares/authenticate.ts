import type { RequestHandler } from "express";

import { UserModel } from "../modules/users/user.model.js";
import { verifyAccessToken } from "../security/tokens.js";
import { USER_STATUSES } from "../shared/constants/roles.js";
import { AppError } from "../shared/errors/AppError.js";

export const authenticate: RequestHandler = async (
  request,
  _response,
  next,
) => {
  try {
    const authorization = request.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      throw new AppError(
        "Authentication is required.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    const token = authorization.slice("Bearer ".length).trim();

    if (!token) {
      throw new AppError(
        "Authentication is required.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    let payload;

    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError(
        "Your access token is invalid or has expired.",
        401,
        "INVALID_ACCESS_TOKEN",
      );
    }

    const user = await UserModel.findById(payload.sub)
      .select("_id role status")
      .lean();

    if (!user || user.status !== USER_STATUSES.ACTIVE) {
      throw new AppError(
        "The account is unavailable.",
        401,
        "ACCOUNT_UNAVAILABLE",
      );
    }

    request.auth = {
      userId: user._id.toString(),
      role: user.role,
    };

    next();
  } catch (error) {
    next(error);
  }
};
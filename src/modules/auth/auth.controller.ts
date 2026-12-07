import type { RequestHandler } from "express";

import {
  clearRefreshCookie,
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
} from "./auth.cookies.js";
import {
  forgotPassword,
  listSessions,
  resendVerification,
  resetPassword,
  revokeOtherSessions,
  revokeSession,
  verifyEmail,
  getCurrentUser,
  loginUser,
  registerTeacher,
  revokeRefreshToken,
  rotateRefreshToken,
} from "./auth.service.js";
import {
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
} from "./auth.validation.js";
import { AppError } from "../../shared/errors/AppError.js";

function getRequestMetadata(request: Parameters<RequestHandler>[0]) {
  return {
    ipAddress: request.ip ?? null,
    userAgent: request.get("user-agent") ?? null,
  };
}

function getRefreshTokenFromCookies(
  request: Parameters<RequestHandler>[0],
): string | undefined {
  const value = request.cookies?.[REFRESH_COOKIE_NAME];

  return typeof value === "string" ? value : undefined;
}

export const register: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const parsed = registerSchema.safeParse(request.body);

    if (!parsed.success) {
      throw new AppError(
        "The registration information is invalid.",
        400,
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const result = await registerTeacher(
      parsed.data,
      getRequestMetadata(request),
    );

    setRefreshCookie(response, result.refreshToken);

    response.status(201).json({
      success: true,
      message: "Teacher account created successfully.",
      data: {
        user: result.user,
        accessToken: result.accessToken,
        accessTokenExpiresIn:
          result.accessTokenExpiresIn,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const parsed = loginSchema.safeParse(request.body);

    if (!parsed.success) {
      throw new AppError(
        "The login information is invalid.",
        400,
        "VALIDATION_ERROR",
        parsed.error.flatten(),
      );
    }

    const result = await loginUser(
      parsed.data,
      getRequestMetadata(request),
    );

    setRefreshCookie(response, result.refreshToken);

    response.status(200).json({
      success: true,
      message: "Logged in successfully.",
      data: {
        user: result.user,
        accessToken: result.accessToken,
        accessTokenExpiresIn:
          result.accessTokenExpiresIn,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const refresh: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const refreshToken =
      getRefreshTokenFromCookies(request);

    if (!refreshToken) {
      throw new AppError(
        "A valid session is required.",
        401,
        "REFRESH_TOKEN_REQUIRED",
      );
    }

    const result = await rotateRefreshToken(
      refreshToken,
      getRequestMetadata(request),
    );

    setRefreshCookie(response, result.refreshToken);

    response.status(200).json({
      success: true,
      data: {
        user: result.user,
        accessToken: result.accessToken,
        accessTokenExpiresIn:
          result.accessTokenExpiresIn,
      },
    });
  } catch (error) {
    clearRefreshCookie(response);
    next(error);
  }
};

export const logout: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    const refreshToken =
      getRefreshTokenFromCookies(request);

    await revokeRefreshToken(refreshToken);
    clearRefreshCookie(response);

    response.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    next(error);
  }
};

export const me: RequestHandler = async (
  request,
  response,
  next,
) => {
  try {
    if (!request.auth) {
      throw new AppError(
        "Authentication is required.",
        401,
        "AUTHENTICATION_REQUIRED",
      );
    }

    const user = await getCurrentUser(
      request.auth.userId,
    );

    response.status(200).json({
      success: true,
      data: {
        user,
      },
    });
  } catch (error) {
    next(error);
  }
};

/** Runs a handler with the body checked by a schema, answering 400 with the problems when it doesn't fit. */
function withBody<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false; error: { flatten: () => unknown } } }, handler: (data: T, request: Parameters<RequestHandler>[0], response: Parameters<RequestHandler>[1]) => Promise<void>): RequestHandler {
  return async (request, response, next) => {
    try {
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) throw new AppError("The information is invalid.", 400, "VALIDATION_ERROR", parsed.error.flatten());
      await handler(parsed.data, request, response);
    } catch (error) {
      next(error);
    }
  };
}

export const verifyEmailHandler = withBody(tokenSchema, async ({ token }, _request, response) => {
  await verifyEmail(token);
  response.status(200).json({ success: true, message: "Email confirmed." });
});

export const resendVerificationHandler: RequestHandler = async (request, response, next) => {
  try {
    await resendVerification(request.auth!.userId);
    response.status(200).json({ success: true, message: "If the email isn't confirmed yet, a new link is on its way." });
  } catch (error) {
    next(error);
  }
};

export const forgotPasswordHandler = withBody(emailOnlySchema, async ({ email }, _request, response) => {
  await forgotPassword(email).catch((error) => console.error(error));
  response.status(200).json({ success: true, message: "If an account uses that email, a reset link is on its way." });
});

export const resetPasswordHandler = withBody(resetPasswordSchema, async ({ token, password }, _request, response) => {
  await resetPassword(token, password);
  clearRefreshCookie(response);
  response.status(200).json({ success: true, message: "Password changed. Sign in with the new password." });
});

export const sessionsHandler: RequestHandler = async (request, response, next) => {
  try {
    const sessions = await listSessions(request.auth!.userId, getRefreshTokenFromCookies(request));
    response.status(200).json({ success: true, data: { sessions } });
  } catch (error) {
    next(error);
  }
};

export const revokeSessionHandler: RequestHandler = async (request, response, next) => {
  try {
    await revokeSession(request.auth!.userId, String(request.params.id));
    response.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

export const revokeOthersHandler: RequestHandler = async (request, response, next) => {
  try {
    await revokeOtherSessions(request.auth!.userId, getRefreshTokenFromCookies(request));
    response.status(200).json({ success: true });
  } catch (error) {
    next(error);
  }
};

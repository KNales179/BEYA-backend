import type { CookieOptions, Response } from "express";

import { env } from "../../config/env.js";

export const REFRESH_COOKIE_NAME = "ta_refresh_token";

function getRefreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/v1/auth",
    maxAge:
      env.REFRESH_TOKEN_EXPIRES_IN_DAYS *
      24 *
      60 *
      60 *
      1000,
  };
}

export function setRefreshCookie(
  response: Response,
  refreshToken: string,
): void {
  response.cookie(
    REFRESH_COOKIE_NAME,
    refreshToken,
    getRefreshCookieOptions(),
  );
}

export function clearRefreshCookie(response: Response): void {
  const options = getRefreshCookieOptions();

  response.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: options.httpOnly,
    secure: options.secure,
    sameSite: options.sameSite,
    path: options.path,
  });
}
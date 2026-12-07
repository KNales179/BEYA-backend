import {
  createHash,
  randomBytes,
  randomUUID,
} from "node:crypto";

import jwt, {
  type JwtPayload,
  type SignOptions,
} from "jsonwebtoken";

import { env } from "../config/env.js";
import type { UserRole } from "../shared/constants/roles.js";

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: UserRole;
  type: "access";
}

export interface GeneratedRefreshToken {
  rawToken: string;
  tokenHash: string;
  expiresAt: Date;
}

export function createAccessToken(
  userId: string,
  role: UserRole,
): string {
  const payload = {
    role,
    type: "access",
  } satisfies Omit<AccessTokenPayload, keyof JwtPayload | "sub">;

  const options: SignOptions = {
    subject: userId,
    jwtid: randomUUID(),
    issuer: "teacher-assistant-api",
    audience: "teacher-assistant-client",
    expiresIn:
        env.ACCESS_TOKEN_EXPIRES_IN as NonNullable<
            SignOptions["expiresIn"]
        >,
    algorithm: "HS256",
  };

  return jwt.sign(
    payload,
    env.ACCESS_TOKEN_SECRET,
    options,
  );
}

export function verifyAccessToken(
  token: string,
): AccessTokenPayload {
  const decoded = jwt.verify(
    token,
    env.ACCESS_TOKEN_SECRET,
    {
      issuer: "teacher-assistant-api",
      audience: "teacher-assistant-client",
      algorithms: ["HS256"],
    },
  );

  if (
    typeof decoded === "string" ||
    decoded.type !== "access" ||
    typeof decoded.sub !== "string" ||
    typeof decoded.role !== "string"
  ) {
    throw new Error("Invalid access-token payload.");
  }

  return decoded as AccessTokenPayload;
}

export function hashRefreshToken(token: string): string {
  return createHash("sha256")
    .update(`${token}.${env.REFRESH_TOKEN_SECRET}`)
    .digest("hex");
}

export function generateRefreshToken(): GeneratedRefreshToken {
  const rawToken = randomBytes(64).toString("base64url");

  const expiresAt = new Date(
    Date.now() +
      env.REFRESH_TOKEN_EXPIRES_IN_DAYS *
        24 *
        60 *
        60 *
        1000,
  );

  return {
    rawToken,
    tokenHash: hashRefreshToken(rawToken),
    expiresAt,
  };
}
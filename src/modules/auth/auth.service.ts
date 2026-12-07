import type { Types } from "mongoose";

import { RefreshTokenModel } from "./refreshToken.model.js";
import { EmailTokenModel } from "./emailToken.model.js";
import { consumeInvite, inviteIsAvailable } from "../invites/invite.service.js";
import { linkMail, sendMail } from "../../mail/mailer.js";
import { createHash, randomBytes } from "node:crypto";
import { UserModel, type User } from "../users/user.model.js";
import { hashPassword, verifyPassword } from "../../security/password.js";
import { env } from "../../config/env.js";
import { TeacherProfileModel } from "../teacher-profiles/teacherProfile.model.js";
import {
  createAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} from "../../security/tokens.js";
import {
  USER_ROLES,
  USER_STATUSES,
  type UserRole,
} from "../../shared/constants/roles.js";
import { AppError } from "../../shared/errors/AppError.js";
import type {
  LoginInput,
  RegisterInput,
} from "./auth.validation.js";

const MAX_FAILED_LOGIN_ATTEMPTS = 5;
const ACCOUNT_LOCK_DURATION_MS = 15 * 60 * 1000;

const dummyPasswordHashPromise = hashPassword(
  "NotARealPassword!123456789",
);

export interface PublicUser {
  id: string;
  email: string;
  role: UserRole;
  status: string;
  emailVerified: boolean;
  createdAt: Date;
}

export interface AuthenticationResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
  accessTokenExpiresIn: string;
}

interface SessionMetadata {
  ipAddress: string | null;
  userAgent: string | null;
}

function createPublicUser(
  user: User & { _id: Types.ObjectId },
): PublicUser {
  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

async function createSession(
  user: User & { _id: Types.ObjectId },
  metadata: SessionMetadata,
): Promise<AuthenticationResult> {
  const generatedRefreshToken = generateRefreshToken();

  await RefreshTokenModel.create({
    userId: user._id,
    tokenHash: generatedRefreshToken.tokenHash,
    expiresAt: generatedRefreshToken.expiresAt,
    revokedAt: null,
    createdByIp: metadata.ipAddress,
    userAgent: metadata.userAgent,
  });

  return {
    user: createPublicUser(user),
    accessToken: createAccessToken(
      user._id.toString(),
      user.role,
    ),
    refreshToken: generatedRefreshToken.rawToken,
    accessTokenExpiresIn: env.ACCESS_TOKEN_EXPIRES_IN,
  };
}

export async function registerTeacher(
  input: RegisterInput,
  metadata: SessionMetadata,
): Promise<AuthenticationResult> {
  const existingUser = await UserModel.findOne({
    email: input.email,
  })
    .select("_id")
    .lean();

  if (existingUser) {
    throw new AppError(
      "An account already exists with that email address.",
      409,
      "EMAIL_ALREADY_REGISTERED",
    );
  }

  // During the beta a free invite code is needed; it is checked here and claimed once the user exists.
  if (env.INVITE_ONLY && !(input.inviteCode && (await inviteIsAvailable(input.inviteCode)))) {
    throw new AppError("That invite code isn't valid or was used already.", 400, "INVALID_INVITE");
  }

  const passwordHash = await hashPassword(input.password);

  try {
    const user = await UserModel.create({
        email: input.email,
        passwordHash,
        role: USER_ROLES.TEACHER,
        status: USER_STATUSES.ACTIVE,
        emailVerified: false,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: null,
        passwordChangedAt: new Date(),
    });

    try {
        await TeacherProfileModel.create({
            userId: user._id,
            firstName: input.firstName,
            middleName: input.middleName ?? null,
            lastName: input.lastName,
            suffix: input.suffix ?? null,
            employeeNumber: null,
            schoolName: null,
            department: null,
            contactNumber: null,
            profileImage: null,
        });
    } catch (profileError) {
        await UserModel.deleteOne({
            _id: user._id,
        });

        throw profileError;
    }

    if (env.INVITE_ONLY) {
      try {
        await consumeInvite(input.inviteCode!, user._id);
      } catch (inviteError) {
        // Someone used the same code at the same moment: undo this account.
        await Promise.all([UserModel.deleteOne({ _id: user._id }), TeacherProfileModel.deleteOne({ userId: user._id })]);
        throw inviteError;
      }
    }

    await sendVerificationEmail(user._id, user.email).catch((mailError) => console.error(mailError));

    return await createSession(user, metadata);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === 11000
    ) {
      throw new AppError(
        "An account already exists with that email address.",
        409,
        "EMAIL_ALREADY_REGISTERED",
      );
    }

    throw error;
  }
}

export async function loginUser(
  input: LoginInput,
  metadata: SessionMetadata,
): Promise<AuthenticationResult> {
  const user = await UserModel.findOne({
    email: input.email,
  }).select("+passwordHash");

  if (!user) {
    const dummyHash = await dummyPasswordHashPromise;
    await verifyPassword(dummyHash, input.password);

    throw new AppError(
      "Invalid email address or password.",
      401,
      "INVALID_CREDENTIALS",
    );
  }

  if (
    user.lockedUntil &&
    user.lockedUntil.getTime() > Date.now()
  ) {
    throw new AppError(
      "The account is temporarily locked. Try again later.",
      423,
      "ACCOUNT_TEMPORARILY_LOCKED",
    );
  }

  if (
    user.lockedUntil &&
    user.lockedUntil.getTime() <= Date.now()
  ) {
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
  }

  if (user.status !== USER_STATUSES.ACTIVE) {
    throw new AppError(
      "The account is unavailable.",
      403,
      "ACCOUNT_UNAVAILABLE",
    );
  }

  const passwordMatches = await verifyPassword(
    user.passwordHash,
    input.password,
  );

  if (!passwordMatches) {
    user.failedLoginAttempts += 1;

    if (
      user.failedLoginAttempts >= MAX_FAILED_LOGIN_ATTEMPTS
    ) {
      user.lockedUntil = new Date(
        Date.now() + ACCOUNT_LOCK_DURATION_MS,
      );

      user.failedLoginAttempts = 0;
    }

    await user.save();

    throw new AppError(
      "Invalid email address or password.",
      401,
      "INVALID_CREDENTIALS",
    );
  }

  user.failedLoginAttempts = 0;
  user.lockedUntil = null;
  user.lastLoginAt = new Date();

  await user.save();

  return createSession(user, metadata);
}

export async function rotateRefreshToken(
  rawRefreshToken: string,
  metadata: SessionMetadata,
): Promise<AuthenticationResult> {
  const tokenHash = hashRefreshToken(rawRefreshToken);

  const storedToken = await RefreshTokenModel.findOne({
    tokenHash,
  });

  if (
    !storedToken ||
    storedToken.revokedAt ||
    storedToken.expiresAt.getTime() <= Date.now()
  ) {
    throw new AppError(
      "The session is invalid or has expired.",
      401,
      "INVALID_REFRESH_TOKEN",
    );
  }

  const user = await UserModel.findById(
    storedToken.userId,
  );

  if (!user || user.status !== USER_STATUSES.ACTIVE) {
    throw new AppError(
      "The account is unavailable.",
      401,
      "ACCOUNT_UNAVAILABLE",
    );
  }

  storedToken.revokedAt = new Date();
  await storedToken.save();

  return createSession(user, metadata);
}

export async function revokeRefreshToken(
  rawRefreshToken: string | undefined,
): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);

  await RefreshTokenModel.updateOne(
    {
      tokenHash,
      revokedAt: null,
    },
    {
      $set: {
        revokedAt: new Date(),
      },
    },
  );
}

export async function getCurrentUser(
  userId: string,
): Promise<PublicUser> {
  const user = await UserModel.findById(userId);

  if (!user || user.status !== USER_STATUSES.ACTIVE) {
    throw new AppError(
      "The account is unavailable.",
      404,
      "USER_NOT_FOUND",
    );
  }

  return createPublicUser(user);
}

// Email links (Plan/01 §6.1): verifying the address and resetting a forgotten password, as in FiCo.

const VERIFY_HOURS = 48;
const RESET_MINUTES = 30;
const hashEmailToken = (raw: string) => createHash("sha256").update(`${raw}.email.${env.REFRESH_TOKEN_SECRET}`).digest("hex");

async function issueEmailToken(userId: Types.ObjectId, purpose: "verify" | "reset", ms: number): Promise<string> {
  // An older link of the same kind stops working when a new one is sent.
  await EmailTokenModel.updateMany({ userId, purpose, usedAt: null }, { $set: { usedAt: new Date() } });
  const raw = randomBytes(32).toString("base64url");
  await EmailTokenModel.create({ userId, purpose, tokenHash: hashEmailToken(raw), expiresAt: new Date(Date.now() + ms), usedAt: null });
  return raw;
}

async function useEmailToken(raw: string, purpose: "verify" | "reset"): Promise<Types.ObjectId> {
  const token = await EmailTokenModel.findOneAndUpdate(
    { tokenHash: hashEmailToken(raw), purpose, usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } },
  );
  if (!token) throw new AppError("This link has expired or was used already.", 400, "INVALID_EMAIL_TOKEN");
  return token.userId;
}

export async function sendVerificationEmail(userId: Types.ObjectId, email: string): Promise<void> {
  const raw = await issueEmailToken(userId, "verify", VERIFY_HOURS * 3600_000);
  await sendMail(
    linkMail(
      email,
      "Confirm your email for BEYA",
      "Welcome to BEYA. Confirm this is your email address so you can reset your password if you ever forget it.",
      "Confirm my email",
      `${env.FRONTEND_URL}/verify-email?token=${raw}`,
      `The link works for ${VERIFY_HOURS} hours. If you didn't sign up for BEYA, you can ignore this email.`,
    ),
  );
}

export async function resendVerification(userId: string): Promise<void> {
  const user = await UserModel.findById(userId);
  if (!user || user.emailVerified) return;
  await sendVerificationEmail(user._id, user.email);
}

export async function verifyEmail(raw: string): Promise<void> {
  const userId = await useEmailToken(raw, "verify");
  await UserModel.updateOne({ _id: userId }, { $set: { emailVerified: true } });
}

/** Always succeeds from the outside, so it can't be used to find out which emails have accounts. */
export async function forgotPassword(email: string): Promise<void> {
  const user = await UserModel.findOne({ email, status: USER_STATUSES.ACTIVE });
  if (!user) return;
  const raw = await issueEmailToken(user._id, "reset", RESET_MINUTES * 60_000);
  await sendMail(
    linkMail(
      user.email,
      "Reset your BEYA password",
      "Someone asked to reset the password of your BEYA account. If it was you, choose a new password:",
      "Choose a new password",
      `${env.FRONTEND_URL}/reset-password?token=${raw}`,
      `The link works for ${RESET_MINUTES} minutes. If you didn't ask, ignore this email; your password stays the same.`,
    ),
  );
}

/** Sets the new password and signs the account out everywhere (every device must sign in again). */
export async function resetPassword(raw: string, password: string): Promise<void> {
  const userId = await useEmailToken(raw, "reset");
  await UserModel.updateOne(
    { _id: userId },
    { $set: { passwordHash: await hashPassword(password), passwordChangedAt: new Date(), failedLoginAttempts: 0, lockedUntil: null, emailVerified: true } },
  );
  await RefreshTokenModel.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

// Signed-in devices (Plan/02 §6.1): each refresh token is one device's session.

export interface DeviceSession {
  id: string;
  userAgent: string | null;
  createdAt: Date;
  current: boolean;
}

export async function listSessions(userId: string, rawCurrent: string | undefined): Promise<DeviceSession[]> {
  const current = rawCurrent ? hashRefreshToken(rawCurrent) : null;
  const tokens = await RefreshTokenModel.find({ userId, revokedAt: null, expiresAt: { $gt: new Date() } })
    .select("+tokenHash")
    .sort({ createdAt: -1 });
  return tokens.map((t) => ({ id: t._id.toString(), userAgent: t.userAgent, createdAt: t.createdAt, current: t.tokenHash === current }));
}

export async function revokeSession(userId: string, sessionId: string): Promise<void> {
  await RefreshTokenModel.updateOne({ _id: sessionId, userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function revokeOtherSessions(userId: string, rawCurrent: string | undefined): Promise<void> {
  const current = rawCurrent ? hashRefreshToken(rawCurrent) : "";
  await RefreshTokenModel.updateMany({ userId, revokedAt: null, tokenHash: { $ne: current } }, { $set: { revokedAt: new Date() } });
}

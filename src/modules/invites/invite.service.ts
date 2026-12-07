import { randomInt } from "node:crypto";

import type { Types } from "mongoose";

import { InviteModel } from "./invite.model.js";
import { AppError } from "../../shared/errors/AppError.js";

// No 0/O or 1/I, so a code read out loud or copied from paper is typed right.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function makeInviteCode(): string {
  const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `BEYA-${part()}-${part()}`;
}

export async function createInvites(count: number, note = ""): Promise<string[]> {
  const codes = Array.from({ length: count }, makeInviteCode);
  await InviteModel.insertMany(codes.map((code) => ({ code, note })));
  return codes;
}

/** Marks the code used by this user, atomically, or throws if it doesn't exist or was used already. */
export async function consumeInvite(code: string, userId: Types.ObjectId): Promise<void> {
  const used = await InviteModel.findOneAndUpdate(
    { code: code.trim().toUpperCase(), usedBy: null },
    { $set: { usedBy: userId, usedAt: new Date() } },
  );
  if (!used) {
    throw new AppError("That invite code isn't valid or was used already.", 400, "INVALID_INVITE");
  }
}

export async function inviteIsAvailable(code: string): Promise<boolean> {
  return !!(await InviteModel.exists({ code: code.trim().toUpperCase(), usedBy: null }));
}

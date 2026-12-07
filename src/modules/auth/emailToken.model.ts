import { Schema, model, type Model, type Types } from "mongoose";

/** A one-time link sent by email: verifying the address, or resetting the password. */
export interface EmailToken {
  userId: Types.ObjectId;
  purpose: "verify" | "reset";
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const emailTokenSchema = new Schema<EmailToken>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    purpose: { type: String, enum: ["verify", "reset"], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

emailTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, name: "delete_expired_email_tokens" });

export const EmailTokenModel: Model<EmailToken> = model<EmailToken>("EmailToken", emailTokenSchema);

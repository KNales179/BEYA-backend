import { Schema, model, type Model, type Types } from "mongoose";

/** A one-time code that lets one teacher sign up during the invite-only beta. */
export interface Invite {
  code: string;
  note: string;
  usedBy: Types.ObjectId | null;
  usedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const inviteSchema = new Schema<Invite>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    note: { type: String, default: "", maxlength: 200 },
    usedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

export const InviteModel: Model<Invite> = model<Invite>("Invite", inviteSchema);

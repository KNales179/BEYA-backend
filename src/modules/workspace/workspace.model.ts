import { Schema, model, type Model, type Types } from "mongoose";

/**
 * A teacher's whole workspace (classes, learners, scores, attendance, assessments, lessons) as one
 * document, the same shape the app holds in memory. `revision` goes up by one on every save, so a save
 * made from an out-of-date copy is refused instead of overwriting newer work.
 */
export interface Workspace {
  userId: Types.ObjectId;
  revision: number;
  data: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const workspaceSchema = new Schema<Workspace>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    revision: { type: Number, required: true, min: 0 },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: true, versionKey: false, minimize: false },
);

export const WorkspaceModel: Model<Workspace> = model<Workspace>("Workspace", workspaceSchema);

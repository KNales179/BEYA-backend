import mongoose from "mongoose";

import { env } from "./env.js";

export async function connectToDatabase(): Promise<void> {
  mongoose.set("strictQuery", true);

  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10_000,
  });

  console.log("MongoDB connected successfully.");
}

export async function disconnectFromDatabase(): Promise<void> {
  await mongoose.disconnect();
  console.log("MongoDB connection closed.");
}

export function getDatabaseStatus(): string {
  const states: Record<number, string> = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };

  return states[mongoose.connection.readyState] ?? "unknown";
}
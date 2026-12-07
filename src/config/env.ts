import "dotenv/config";

import { z } from "zod";

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce.number().int().positive().default(5000),

  FRONTEND_URL: z
    .string()
    .url("FRONTEND_URL must be a valid URL")
    .default("http://localhost:5173"),

  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),

  ACCESS_TOKEN_SECRET: z
    .string()
    .min(64, "ACCESS_TOKEN_SECRET must contain at least 64 characters"),

  REFRESH_TOKEN_SECRET: z
    .string()
    .min(64, "REFRESH_TOKEN_SECRET must contain at least 64 characters"),

  ACCESS_TOKEN_EXPIRES_IN: z.string().default("15m"),

  REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce
    .number()
    .int()
    .min(1)
    .max(30)
    .default(7),

  // Sign-up needs an invite code during the beta (Plan/01 §6.1). "false" opens it to anyone.
  INVITE_ONLY: z
    .enum(["true", "false"])
    .default("true")
    .transform((value) => value === "true"),

  // Email through Brevo. Without a key, the emails are written to the console instead (development).
  BREVO_API_KEY: z.string().optional(),
  MAIL_FROM_EMAIL: z.string().email().optional(),
  MAIL_FROM_NAME: z.string().default("BEYA"),

  // Proxies in front of the app (Vercel's rewrite, then Render): how many to trust for the client IP.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(2),
});

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  console.error("Invalid environment configuration:");

  for (const issue of parsedEnvironment.error.issues) {
    console.error(`- ${issue.path.join(".")}: ${issue.message}`);
  }

  process.exit(1);
}

export const env = parsedEnvironment.data;
import { z } from "zod";

const emailSchema = z
  .string()
  .trim()
  .email("Enter a valid email address.")
  .max(254)
  .transform((email) => email.toLowerCase());

const passwordSchema = z
  .string()
  .min(12, "Password must contain at least 12 characters.")
  .max(128, "Password cannot exceed 128 characters.")
  .regex(/[a-z]/, "Password must contain a lowercase letter.")
  .regex(/[A-Z]/, "Password must contain an uppercase letter.")
  .regex(/[0-9]/, "Password must contain a number.")
  .regex(
    /[^A-Za-z0-9]/,
    "Password must contain a special character.",
  );

export const registerSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(100)
    .regex(
      /^[\p{L}\p{M} .'-]+$/u,
      "First name contains unsupported characters.",
    ),

  middleName: z
    .string()
    .trim()
    .max(100)
    .transform((value) => value || null)
    .nullable()
    .optional(),

  lastName: z
    .string()
    .trim()
    .min(1, "Last name is required.")
    .max(100)
    .regex(
      /^[\p{L}\p{M} .'-]+$/u,
      "Last name contains unsupported characters.",
    ),

  suffix: z
    .string()
    .trim()
    .max(20)
    .transform((value) => value || null)
    .nullable()
    .optional(),

  email: emailSchema,
  password: passwordSchema,
  inviteCode: z.string().trim().max(40).optional(),
});

export const emailOnlySchema = z.object({ email: emailSchema });
export const tokenSchema = z.object({ token: z.string().min(10).max(200) });
export const resetPasswordSchema = z.object({ token: z.string().min(10).max(200), password: passwordSchema });

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Password is required.")
    .max(128, "Password cannot exceed 128 characters."),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
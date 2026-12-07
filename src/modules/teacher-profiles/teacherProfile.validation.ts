import { z } from "zod";

const personNameSchema = z
  .string()
  .trim()
  .min(1, "This name is required.")
  .max(100, "Name cannot exceed 100 characters.")
  .regex(
    /^[\p{L}\p{M} .'-]+$/u,
    "Name contains unsupported characters.",
  );

const optionalText = (maximumLength: number) =>
  z
    .string()
    .trim()
    .max(maximumLength)
    .transform((value) => value || null)
    .nullable()
    .optional();

export const registrationProfileSchema = z.object({
  firstName: personNameSchema,
  middleName: optionalText(100),
  lastName: personNameSchema,
  suffix: optionalText(20),
});

export const updateTeacherProfileSchema = z
  .object({
    firstName: personNameSchema.optional(),
    middleName: optionalText(100),
    lastName: personNameSchema.optional(),
    suffix: optionalText(20),
    employeeNumber: optionalText(100),
    schoolName: optionalText(200),
    department: optionalText(150),

    contactNumber: z
      .string()
      .trim()
      .max(30)
      .regex(
        /^[0-9+() -]*$/,
        "Enter a valid contact number.",
      )
      .transform((value) => value || null)
      .nullable()
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "Provide at least one profile field.",
  );

export type RegistrationProfileInput = z.infer<
  typeof registrationProfileSchema
>;

export type UpdateTeacherProfileInput = z.infer<
  typeof updateTeacherProfileSchema
>;
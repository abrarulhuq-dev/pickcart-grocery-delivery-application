import { z } from "zod";

export const updateUserProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Name cannot be empty")
      .max(100, "Name cannot exceed 100 characters")
      .optional(),

    avatar: z
      .string()
      .url("Avatar must be a valid URL")
      .nullable()
      .optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "At least one field is required to update",
    }
  );

export type UpdateUserProfileInput = z.infer<
  typeof updateUserProfileSchema
>;
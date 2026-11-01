import type { RequestHandler } from "express";
import { prisma } from "../../lib/prisma.js";
import { getUser, updateUserProfile } from "./users.service.js";
import { updateUserProfileSchema } from "./users.validation.js";

export const getCurrentUserController: RequestHandler = async (
  req,
  res,
  next,
) => {
  try {
    const auth = res.locals.auth as
      | { userId: string; role: "CUSTOMER" | "ADMIN" }
      | undefined;

    if (!auth) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const user = await  getUser(auth.userId);

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};


// Update user profile controller not used in this project, but could be used in the future
export const updateUserProfileController: RequestHandler = async (
  req,
  res,
  next,
) => {
  const auth = res.locals.auth as
    | { userId: string; role: "CUSTOMER" | "ADMIN" }
    | undefined;

  if (!auth) {
    return res.status(401).json({
      success: false,
      message: "Authentication required",
    });
  }

  const validation = updateUserProfileSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Invalid profile update data",
      errors: validation.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    });
  }

  try {
    const user = await updateUserProfile(auth.userId, validation.data);

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

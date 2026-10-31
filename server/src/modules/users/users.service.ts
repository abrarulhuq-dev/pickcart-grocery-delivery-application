import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { UpdateUserProfileInput } from "./users.validation.js";


export async function updateUserProfile(
  userId: string,
  input: UpdateUserProfileInput,
) {
  try {
    const user = await prisma.user.update({
      where: {
        id: userId,
      },
      data: input,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        emailVerified: true,
        createdAt: true,
      },
    });

    return user;
  } catch (error) {
    // P2025 means Prisma couldn't find the record to update.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return null;
    }

    throw error;
  }
}

import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { AppError } from "../../utils/AppError.js";
import { UpdateUserProfileInput } from "./users.validation.js";

export class UserServiceError extends AppError {
   constructor(message: string, statusCode: number) {
       super(message, statusCode);
       this.name = "UserServiceError";
   }
}

export async function getUser(userId: string) {

    const user = await prisma.user.findUnique({
        where: {
            id: userId
        },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            avatar: true,
            emailVerified: true,
            createdAt: true
        }
    });

    if (!user) {
        throw new UserServiceError("User account no longer exists", 404);
    }

    return user

    
}

// Update the user profile service function not used in this project, but could be used in the future
export async function updateUserProfile(
  userId: string,
  input: UpdateUserProfileInput,
) {
  try {
    const user = await prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        name: input.name,
        avatar: input.avatar,
      },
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
      throw new UserServiceError("User account no longer exists", 404);
    }

    throw error;
  }
}

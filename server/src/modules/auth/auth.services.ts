import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { RequestMetadata, SafeUser } from "../../types/types.js";
import {
  createAccessToken,
  createRefreshToken,
  getRefreshTokenExpiry,
  hashRefreshToken,
} from "./auth.tokens.js";
import { LoginInput, RegisterInput } from "./auth.validation.js";
import argon2 from "argon2";

export class AuthServiceError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "AuthServicesError";
  }
}

// TODO: remove this function and use the one in auth.tokens
function tosafeUser(user: SafeUser): SafeUser {
  return user;
}

// Creates an authenticated session
async function createAuthenticatedSession(
  user: SafeUser,
  metadata: RequestMetadata,
) {
  const refreshToken = createRefreshToken();

  await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: getRefreshTokenExpiry(),
      userAgent: metadata.useragent?.slice(0, 500),
      ipAddress: metadata.ipAddress?.slice(0, 100),
    },
  });

  return {
    user: tosafeUser(user),
    accessToken: createAccessToken({
      _id: user.id,
      role: user.role,
    }),
    refreshToken,
  };
}

export async function registerUser(
  input: RegisterInput,
  metadata: RequestMetadata = {},
) {
  const passwordHash = await argon2.hash(input.password, {
    type: argon2.argon2id,
  });

  try {

    // For production-grade consistency, we'll improve this by putting user and session creation into a single transaction so a failed session creation cannot leave a partially completed registration.
    const user = await prisma.$transaction(async (tx) => {
      const createUser = await tx.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          emailVerified: true,
        },
      });

      return createUser;
    });

    return await createAuthenticatedSession(user, metadata);
    
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new AuthServiceError(
        "An account with this email already exists",
        409,
      );
    }

    throw error;
  }
}

export async function loginUser(
  input: LoginInput,
  metadata: RequestMetadata = {},
) {
    const user = await prisma.user.findUnique({
      where: {
        email: input.email,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        emailVerified: true,
        passwordHash: true,
      },
    });

    if (
      !user ||
      !user.passwordHash ||
      !(await argon2.verify(user.passwordHash, input.password))
    ) {
      throw new AuthServiceError("Invalid email or password", 401);
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;

    return await createAuthenticatedSession(safeUser, metadata);
 
}

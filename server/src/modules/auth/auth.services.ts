import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import {
  RequestMetadata,
  SafeUser,
  SessionMetadata,
} from "../../types/types.js";
import {
  createAccessToken,
  createRefreshToken,
  getRefreshTokenExpiry,
  hashRefreshToken,
} from "./auth.tokens.js";
import {
  GoogleLoginInput,
  LoginInput,
  RegisterInput,
} from "./auth.validation.js";
import argon2 from "argon2";
import { verifyGoogleIdToken } from "./google.auth.js";
import { AppError } from "../../utils/AppError.js";

export class AuthServiceError extends AppError {
  constructor(message: string, statusCode: number) {
    super(message, statusCode);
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
  const refreshToken = createRefreshToken(); // create a new refresh token

  await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash: hashRefreshToken(refreshToken), // hash the refresh token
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
    // Create the user and refresh token in a transaction. So, if the user creation fails, the refresh token will not be created or updated and the transaction will be rolled back
    const result = await prisma.$transaction(
      async (tx) => {
        const user = await tx.user.create({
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

        const refreshToken = createRefreshToken();

        await tx.refreshSession.create({
          data: {
            userId: user.id,
            tokenHash: hashRefreshToken(refreshToken),
            expiresAt: getRefreshTokenExpiry(),
            userAgent: metadata.useragent?.slice(0, 500),
            ipAddress: metadata.ipAddress?.slice(0, 100),
          },
        });

        return {
          user,
          refreshToken,
          accessToken: createAccessToken({
            _id: user.id,
            role: user.role,
          }),
        };
      },
      {
        maxWait: 10000, // The maximum time in milliseconds to wait for a connection to the database before throwing an error. If the database is under heavy load, this can be increased to avoid unnecessary failures.
        timeout: 20000, // The maximum time in milliseconds to wait for the transaction to complete before throwing an error. If the transaction is expected to take longer, this can be increased to avoid unnecessary failures.
      },
    );

    return result;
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

export async function refreshAuthenticatedSession(
  rawRefreshToken: string,
  metadata: SessionMetadata = {},
) {
  const tokenHash = hashRefreshToken(rawRefreshToken);

  const now = new Date();

  // Find the existing refresh session
  const existingSession = await prisma.refreshSession.findUnique({
    where: {
      tokenHash,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          emailVerified: true,
          createdAt: true,
        },
      },
    },
  });

  // REject unknown, revoked, or exprired Tokens
  if (
    !existingSession ||
    existingSession.revokedAt !== null ||
    existingSession.expiresAt <= now
  ) {
    throw new AuthServiceError("Invalid refresh token", 401);
  }

  // Generate the replacement token
  const newRefreshToken = createRefreshToken();
  const newRefreshTokenHash = hashRefreshToken(newRefreshToken);
  const newExpiry = getRefreshTokenExpiry();

  // Revoke the old session and create the new session atomically
  const rotated = await prisma.$transaction(async (tx) => {
    const revokeResult = await tx.refreshSession.updateMany({
      where: {
        id: existingSession.id,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      data: {
        revokedAt: now,
      },
    });

    if (revokeResult.count !== 1) {
      return false;
    }

    await tx.refreshSession.create({
      data: {
        tokenHash: newRefreshTokenHash,
        userId: existingSession.userId,
        expiresAt: newExpiry,
        userAgent: metadata.userAgent,
        ipAddress: metadata.ipAddress,
      },
    });

    return true;
  });

  if (!rotated) {
    throw new AuthServiceError("Invalid or expired refresh token", 401);
  }

  // Issue a new access token.
  return {
    user: existingSession.user,
    accessToken: createAccessToken({
      _id: existingSession.user.id,
      role: existingSession.user.role,
    }),
    refreshToken: newRefreshToken,
  };
}

export async function googleLoginUser(
  input: GoogleLoginInput,
  metadata: RequestMetadata = {},
) {
  const googleUser = await verifyGoogleIdToken(input.idToken);

  const existingAccount = await prisma.oAuthAccount.findUnique({
    where: {
      provider_providerAccountId: {
        provider: "GOOGLE",
        providerAccountId: googleUser.googleId,
      },
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          emailVerified: true,
          createdAt: true,
        },
      },
    },
  });

  let user = existingAccount?.user;

  if (!user) {
    const existingEmailUser = await prisma.user.findUnique({
      where: { email: googleUser.email },
      select: { id: true },
    });

    if (existingEmailUser) {
      throw new AuthServiceError(
        "An account with this email already exists. Sign in using your existing method.",
        409,
      );
    }

    try {
      user = await prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            name: googleUser.name,
            email: googleUser.email,
            emailVerified: true,
            accounts: {
              create: {
                provider: "GOOGLE",
                providerAccountId: googleUser.googleId,
              },
            },
          },
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            emailVerified: true,
            createdAt: true,
          },
        });

        return newUser;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new AuthServiceError(
          "An account with this email or Google identity already exists. Please try signing in again.",
          409,
        );
      }

      throw error;
    }
  }

  const refreshToken = createRefreshToken();

  await prisma.refreshSession.create({
    data: {
      tokenHash: hashRefreshToken(refreshToken),
      userId: user.id,
      expiresAt: getRefreshTokenExpiry(),
      userAgent: metadata.useragent,
      ipAddress: metadata.ipAddress,
    },
  });

  return {
    user,
    accessToken: createAccessToken({
      _id: user.id,
      role: user.role,
    }),
    refreshToken,
  };
}

import jwt, { JwtPayload } from "jsonwebtoken";
import { env } from "../../Config/env.js";
import { createHash, randomBytes } from "node:crypto";

const ACCESS_TOKEN_TTL = "15m";  // 15 minutes 
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  role: "CUSTOMER" | "ADMIN";
}

// Signs a JWT for the authenticated user
export function createAccessToken(user: {
  _id: string;
  role: "CUSTOMER" | "ADMIN";
}): string {
  return jwt.sign(
    {
      role: user.role,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: "HS256", // Hashing algorithm
      subject: user._id, // The subject of the token
      expiresIn: ACCESS_TOKEN_TTL, // The token will expire in 15 minutes
      issuer: "pickcart-api", // The issuer of the token
      audience: "pickcart-client", // The audience of the token
    }, 
  );
}

// Verifies the signature and standard claims
export function VerifyAccessToken(token: string): AccessTokenPayload {

  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ["HS256"], // Hashing algorithm 
    issuer: "pickcart-api",
    audience: "pickcart-client",
  });



  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    payload.role !== "CUSTOMER" &&
    payload.role !== "ADMIN"
  ) {
    throw new Error("Invalid access token payload");
  }


  return payload as AccessTokenPayload;
}


// Generates a new secret for a refresh session
export function createRefreshToken() : string {
    return randomBytes(48).toString("base64url");
}


// Creates the hash stored in RefreshSession.tokenHash
export function hashRefreshToken(token : string) : string {
    return createHash("sha256").update(token).digest("base64url");
}


// Calculates the refresh-session expiry date
export function getRefreshTokenExpiry(): Date {
  return new Date(Date.now() + REFRESH_TOKEN_TTL_MS);
} 

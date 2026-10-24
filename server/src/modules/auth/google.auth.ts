import { OAuth2Client } from "google-auth-library";
import { env } from "../../Config/env.js";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID);

export type VerifiedGoogleUser = {
  googleId: string;
  email: string;
  name: string;
  emailVerified: boolean;
  picture?: string;
};

export async function verifyGoogleIdToken(
  idToken: string,
): Promise<VerifiedGoogleUser> {
    
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: env.GOOGLE_CLIENT_ID,
  });

  const payload = ticket.getPayload();

  if (
    !payload ||
    typeof payload.sub !== "string" ||
    typeof payload.email !== "string" ||
    typeof payload.name !== "string" ||
    payload.email_verified !== true
  ) {
    throw new Error("Invalid Google account claims");
  }


  return {
    googleId: payload.sub,
    email: payload.email.toLowerCase(),
    name: payload.name,
    emailVerified: true,
    picture: payload.picture,
  };
}

import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../lib/prisma.js";
import app from "../app.js";
import request from "supertest";
import { verifyGoogleIdToken } from "../modules/auth/google.auth.js";

vi.mock("../modules/auth/google.auth.js", () => ({
  verifyGoogleIdToken: vi.fn(),
}));

describe("Authentication integration", () => {
  const email = `integration-${randomUUID()}@pickcart.test`;
  const loginEmail = `login-${randomUUID()}@pickcart.test`;
  const incorrectPasswordEmail = `wrong-password-${randomUUID()}@pickcart.test`;
  const refreshEmail = `refresh-${randomUUID()}@pickcart.test`;
  const reuseEmail = `reuse-${randomUUID()}@pickcart.test`;
  const logoutEmail = `logout-${randomUUID()}@pickcart.test`;
  const logoutReuseEmail = `logout-reuse-${randomUUID()}@pickcart.test`;
  const googleEmail = `google-${randomUUID()}@pickcart.test`;
  const existingGoogleEmail = `existing-google-${randomUUID()}@pickcart.test`;
  const googleConflictEmail = `google-conflict-${randomUUID()}@pickcart.test`;

  // Connect to the test database
  beforeAll(async () => {
    restoreMocks: true;
    await prisma.$connect();
  });

  // Delete the users created by the tests
  afterAll(async () => {
    try {
      for (const testEmail of [
        email,
        loginEmail,
        incorrectPasswordEmail,
        refreshEmail,
        reuseEmail,
        logoutEmail,
        logoutReuseEmail,
        googleEmail,
        existingGoogleEmail,
        googleConflictEmail,
      ]) {
        const user = await prisma.user.findUnique({
          where: { email: testEmail },
        });

        if (user) {
          await prisma.refreshSession.deleteMany({
            where: { userId: user.id },
          });

          await prisma.user.delete({
            where: { id: user.id },
          });
        }
      }
    } finally {
      // Disconnect from the test database
      await prisma.$disconnect();
    }
  });

  // Register a new user test case
  it("registers a new user and creates a refresh session", async () => {
    // Send the request with user agent and body
    const response = await request(app)
      .post("/api/auth/register")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        name: "Test User",
        email,
        password: "StrongPassword123!",
      });

    // Check HTTP response
    expect(response.statusCode).toBe(201);

    expect(response.body).toMatchObject({
      success: true,
      message: "Account created successfully",
    });

    expect(response.body.data.user).toMatchObject({
      name: "Test User",
      email,
    });

    expect(response.body.data.accessToken).toBeTypeOf("string");

    // Check refresh cookie
    const setCookie = response.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie.join(";")
      : (setCookie ?? "");

    expect(cookies).toContain("refreshToken=");
    expect(cookies.toLowerCase()).toContain("httponly");

    // Verify user exists in PostgreSQL
    const savedUser = await prisma.user.findUnique({
      where: { email },
    });

    expect(savedUser).not.toBeNull();
    expect(savedUser?.name).toBe("Test User");
    expect(savedUser?.email).toBe(email);
    expect(savedUser?.passwordHash).not.toBeNull();

    // Verify refresh session was created
    const sessions = await prisma.refreshSession.findMany({
      where: { userId: savedUser!.id },
    });

    expect(sessions).toHaveLength(1);
    expect(sessions[0].tokenHash).toBeTruthy();
    expect(sessions[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  // Login an existing user test case
  it("logs in an existing user", async () => {
    const password = "StrongPassword123!";

    // 1. Arrange: create a user through the real registration API
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        name: "Login Test User",
        email: loginEmail,
        password,
      });

    expect(registerResponse.statusCode).toBe(201);

    // 2. Act: login with the registered user's credentials
    const loginResponse = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        email: loginEmail,
        password,
      });

    // 3. Assert: HTTP response
    expect(loginResponse.statusCode).toBe(200);

    expect(loginResponse.body).toMatchObject({
      success: true,
    });

    expect(loginResponse.body.data.user).toMatchObject({
      name: "Login Test User",
      email: loginEmail,
    });

    expect(loginResponse.body.data.accessToken).toBeTypeOf("string");

    // 4. Check refresh cookie
    const setCookie = loginResponse.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie.join(";")
      : (setCookie ?? "");

    expect(cookies).toContain("refreshToken=");
    expect(cookies.toLowerCase()).toContain("httponly");

    // 5. Verify user exists in PostgreSQL
    const savedUser = await prisma.user.findUnique({
      where: { email: loginEmail },
    });

    expect(savedUser).not.toBeNull();

    // 6. Verify refresh session exists in PostgreSQL
    const sessions = await prisma.refreshSession.findMany({
      where: { userId: savedUser!.id },
    });

    expect(sessions.length).toBeGreaterThan(0);

    expect(sessions.every((session) => session.tokenHash.length > 0)).toBe(
      true,
    );
  });

  // Login with an unknown email
  it("rejects login when the email does not exist", async () => {
    // Arrange: generate an email that does not exist
    const unknownEmail = `unknown-${randomUUID()}@pickcart.test`;

    // Verify the email doesn't already exist
    const existingUser = await prisma.user.findUnique({
      where: { email: unknownEmail },
    });

    expect(existingUser).toBeNull();

    // Act: attempt to login
    const response = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        email: unknownEmail,
        password: "StrongPassword123!",
      });

    // Assert: HTTP response
    expect(response.statusCode).toBe(401);

    expect(response.body.success).toBe(false);

    // Verify no refresh cookie was issued
    expect(response.headers["set-cookie"]).toBeUndefined();

    // Verify no user was created
    const savedUser = await prisma.user.findUnique({
      where: { email: unknownEmail },
    });

    expect(savedUser).toBeNull();
  });

  // Login with an incorrect password
  it("rejects login when the password is incorrect", async () => {
    const password = "StrongPassword123!";
    const incorrectPassword = "WrongPassword123!";

    // Arrange: register a real user
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        name: "Wrong Password User",
        email: incorrectPasswordEmail,
        password,
      });

    expect(registerResponse.statusCode).toBe(201);

    // Find the user in PostgreSQL
    const savedUser = await prisma.user.findUnique({
      where: { email: incorrectPasswordEmail },
    });

    expect(savedUser).not.toBeNull();

    // Record the number of existing refresh sessions
    const sessionsBefore = await prisma.refreshSession.count({
      where: { userId: savedUser!.id },
    });

    // Act: attempt login with the wrong password
    const response = await request(app)
      .post("/api/auth/login")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        email: incorrectPasswordEmail,
        password: incorrectPassword,
      });

    // Assert: login must fail
    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);

    // No refresh cookie should be issued
    expect(response.headers["set-cookie"]).toBeUndefined();

    // Verify that no additional refresh session was created
    const sessionsAfter = await prisma.refreshSession.count({
      where: { userId: savedUser!.id },
    });

    expect(sessionsAfter).toBe(sessionsBefore);
  });

  // Refresh a valid refresh token
  it("refreshes a valid refresh token and rotates the session", async () => {
    const password = "StrongPassword123!";

    // 1. Arrange: register a user
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        name: "Refresh Test User",
        email: refreshEmail,
        password,
      });

    expect(registerResponse.statusCode).toBe(201);

    // 2. Extract the refresh cookie from registration
    const registrationSetCookie = registerResponse.headers["set-cookie"];

    const registrationCookies = Array.isArray(registrationSetCookie)
      ? registrationSetCookie
      : registrationSetCookie
        ? [registrationSetCookie]
        : [];

    const oldRefreshCookie = registrationCookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(oldRefreshCookie).toBeDefined();

    // Extract only the cookie name and value.
    // Remove attributes such as HttpOnly, Path and SameSite.
    const oldCookiePair = oldRefreshCookie!.split(";")[0];

    // 3. Find the user in PostgreSQL
    const savedUser = await prisma.user.findUnique({
      where: { email: refreshEmail },
    });

    expect(savedUser).not.toBeNull();

    // 4. Record the existing refresh session
    const sessionsBefore = await prisma.refreshSession.findMany({
      where: { userId: savedUser!.id },
    });

    expect(sessionsBefore).toHaveLength(1);

    const oldTokenHash = sessionsBefore[0].tokenHash;

    // 5. Act: send the refresh request
    const refreshResponse = await request(app)
      .post("/api/auth/refresh")
      .set("User-Agent", "PickCart-Integration-Test")
      .set("Cookie", oldCookiePair);

    // 6. Check HTTP response
    expect(refreshResponse.statusCode).toBe(200);

    expect(refreshResponse.body.success).toBe(true);

    expect(refreshResponse.body.data.accessToken).toBeTypeOf("string");

    // 7. Check replacement refresh cookie
    const refreshSetCookie = refreshResponse.headers["set-cookie"];

    const refreshCookies = Array.isArray(refreshSetCookie)
      ? refreshSetCookie
      : refreshSetCookie
        ? [refreshSetCookie]
        : [];

    const newRefreshCookie = refreshCookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(newRefreshCookie).toBeDefined();
    expect(newRefreshCookie!.toLowerCase()).toContain("httponly");

    // The replacement cookie should contain a different token.
    const newCookiePair = newRefreshCookie!.split(";")[0];

    expect(newCookiePair).not.toBe(oldCookiePair);

    // 8. Verify refresh-session rotation in PostgreSQL
    const sessionsAfter = await prisma.refreshSession.findMany({
      where: { userId: savedUser!.id },
      orderBy: { createdAt: "asc" },
    });

    expect(sessionsAfter).toHaveLength(2);

    const oldSession = sessionsAfter.find(
      (session) => session.tokenHash === oldTokenHash,
    );

    const newSession = sessionsAfter.find(
      (session) => session.tokenHash !== oldTokenHash,
    );

    expect(oldSession).toBeDefined();
    expect(oldSession!.revokedAt).not.toBeNull();

    expect(newSession).toBeDefined();
    expect(newSession!.revokedAt).toBeNull();
  });

  it("rejects reuse of an old refresh token after rotation", async () => {
    const password = "StrongPassword123!";

    // 1. Register a user
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Token Reuse User",
        email: reuseEmail,
        password,
      });

    expect(registerResponse.statusCode).toBe(201);

    // 2. Extract the original refresh cookie
    const registrationSetCookie = registerResponse.headers["set-cookie"];

    const registrationCookies = Array.isArray(registrationSetCookie)
      ? registrationSetCookie
      : registrationSetCookie
        ? [registrationSetCookie]
        : [];

    const oldRefreshCookie = registrationCookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(oldRefreshCookie).toBeDefined();

    const oldCookiePair = oldRefreshCookie!.split(";")[0];

    // 3. Rotate the refresh token
    const firstRefreshResponse = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", oldCookiePair);

    expect(firstRefreshResponse.statusCode).toBe(200);

    // 4. Try using the OLD refresh token again
    const reuseResponse = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", oldCookiePair);

    // 5. The server must reject it
    expect(reuseResponse.statusCode).toBe(401);
    expect(reuseResponse.body.success).toBe(false);
  });

  it("rejects refresh requests when the refresh cookie is missing", async () => {
    // Send a refresh request without a Cookie header
    const response = await request(app).post("/api/auth/refresh");

    // The request must be rejected
    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);

    // The server should clear the refresh cookie
    const setCookie = response.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];

    const clearedCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(clearedCookie).toBeDefined();
    expect(clearedCookie!.toLowerCase()).toContain("httponly");
  });

  it("rejects an invalid refresh token and clears the cookie", async () => {
    const response = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", "refreshToken=invalid-tampered-token");

    // Invalid token must be rejected
    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);

    // Server should clear the invalid cookie
    const setCookie = response.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];

    const clearedCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(clearedCookie).toBeDefined();
    expect(clearedCookie!.toLowerCase()).toContain("httponly");
  });

  it("logs out a user and revokes their refresh session", async () => {
    const password = "StrongPassword123!";

    // 1. Register a user
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        name: "Logout Test User",
        email: logoutEmail,
        password,
      });

    expect(registerResponse.statusCode).toBe(201);

    // 2. Extract refresh cookie
    const setCookie = registerResponse.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];

    const refreshCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(refreshCookie).toBeDefined();

    const cookiePair = refreshCookie!.split(";")[0];

    // 3. Find the registered user
    const savedUser = await prisma.user.findUnique({
      where: { email: logoutEmail },
    });

    expect(savedUser).not.toBeNull();

    // 4. Get the refresh session before logout
    const sessionsBefore = await prisma.refreshSession.findMany({
      where: { userId: savedUser!.id },
    });

    expect(sessionsBefore).toHaveLength(1);
    expect(sessionsBefore[0].revokedAt).toBeNull();

    // 5. Perform logout
    const logoutResponse = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", cookiePair);

    // 6. Verify HTTP response
    expect(logoutResponse.statusCode).toBe(200);
    expect(logoutResponse.body.success).toBe(true);

    // 7. Verify refresh session was revoked
    const sessionsAfter = await prisma.refreshSession.findMany({
      where: { userId: savedUser!.id },
    });

    expect(sessionsAfter).toHaveLength(1);
    expect(sessionsAfter[0].revokedAt).not.toBeNull();

    // 8. Verify refresh cookie was cleared
    const logoutSetCookie = logoutResponse.headers["set-cookie"];

    const logoutCookies = Array.isArray(logoutSetCookie)
      ? logoutSetCookie
      : logoutSetCookie
        ? [logoutSetCookie]
        : [];

    const clearedCookie = logoutCookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(clearedCookie).toBeDefined();
    expect(clearedCookie!.toLowerCase()).toContain("httponly");
  });

  it("allows logout when the refresh cookie is missing", async () => {
    const response = await request(app).post("/api/auth/logout");

    // Logout should succeed even without a refresh token
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);

    // Verify that the refresh cookie is cleared
    const setCookie = response.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];

    const clearedCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(clearedCookie).toBeDefined();
    expect(clearedCookie!.toLowerCase()).toContain("httponly");
  });

  it("rejects a refresh token after logout", async () => {
    const password = "StrongPassword123!";

    // 1. Register a user
    const registerResponse = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Logout Reuse User",
        email: logoutReuseEmail,
        password,
      });

    expect(registerResponse.statusCode).toBe(201);

    // 2. Extract refresh cookie
    const setCookie = registerResponse.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];

    const refreshCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(refreshCookie).toBeDefined();

    const cookiePair = refreshCookie!.split(";")[0];

    // 3. Find the user and original refresh session
    const savedUser = await prisma.user.findUnique({
      where: { email: logoutReuseEmail },
    });

    expect(savedUser).not.toBeNull();

    const sessionBefore = await prisma.refreshSession.findFirst({
      where: {
        userId: savedUser!.id,
        revokedAt: null,
      },
    });

    expect(sessionBefore).not.toBeNull();

    // 4. Logout
    const logoutResponse = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", cookiePair);

    expect(logoutResponse.statusCode).toBe(200);

    // 5. Verify that the session was revoked
    const revokedSession = await prisma.refreshSession.findUnique({
      where: { id: sessionBefore!.id },
    });

    expect(revokedSession).not.toBeNull();
    expect(revokedSession!.revokedAt).not.toBeNull();

    // 6. Try to refresh using the old cookie
    const refreshResponse = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", cookiePair);

    expect(refreshResponse.statusCode).toBe(401);
    expect(refreshResponse.body.success).toBe(false);
  });

  it("registers a new Google user and creates an authenticated session", async () => {
    // Arrange: mock Google's verified identity
    vi.mocked(verifyGoogleIdToken).mockResolvedValue({
      googleId: `google-${randomUUID()}`,
      email: googleEmail,
      name: "Google Integration User",
      emailVerified: true,
    });

    // Act: call the actual Google login endpoint
    const response = await request(app)
      .post("/api/auth/google")
      .set("User-Agent", "PickCart-Integration-Test")
      .send({
        idToken: "mock-google-id-token",
      });

    // Assert: HTTP response
    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.user.email).toBe(googleEmail);
    expect(response.body.data.user.name).toBe("Google Integration User");
    expect(response.body.data.accessToken).toBeTypeOf("string");

    // Assert: refresh cookie
    const setCookie = response.headers["set-cookie"];

    const cookies = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];

    const refreshCookie = cookies.find((cookie) =>
      cookie.startsWith("refreshToken="),
    );

    expect(refreshCookie).toBeDefined();
    expect(refreshCookie!.toLowerCase()).toContain("httponly");

    // Assert: user persisted in PostgreSQL
    const savedUser = await prisma.user.findUnique({
      where: { email: googleEmail },
      include: { accounts: true },
    });

    expect(savedUser).not.toBeNull();
    expect(savedUser!.emailVerified).toBe(true);
    expect(savedUser!.passwordHash).toBeNull();

    // Assert: Google OAuth account created
    expect(savedUser!.accounts).toHaveLength(1);
    expect(savedUser!.accounts[0].provider).toBe("GOOGLE");

    // Assert: refresh session created
    const sessions = await prisma.refreshSession.findMany({
      where: { userId: savedUser!.id },
    });

    expect(sessions).toHaveLength(1);
    expect(sessions[0].revokedAt).toBeNull();
    expect(sessions[0].tokenHash).toBeTruthy();
  });

  
it("signs in an existing Google user without creating duplicate records", async () => {
  const googleId = `google-${randomUUID()}`;

  // Arrange: same Google identity for both requests
  vi.mocked(verifyGoogleIdToken).mockResolvedValue({
    googleId,
    email: existingGoogleEmail,
    name: "Existing Google User",
    emailVerified: true,
  });

  // First Google login: creates the user
  const firstResponse = await request(app)
    .post("/api/auth/google")
    .send({ idToken: "mock-google-id-token" });

  expect(firstResponse.statusCode).toBe(200);

  const firstUser = await prisma.user.findUnique({
    where: { email: existingGoogleEmail },
    include: { accounts: true },
  });

  expect(firstUser).not.toBeNull();

  // Record database state after first login
  const usersBefore = await prisma.user.count({
    where: { email: existingGoogleEmail },
  });

  const accountsBefore = await prisma.oAuthAccount.count({
    where: {
      provider: "GOOGLE",
      providerAccountId: googleId,
    },
  });

  const sessionsBefore = await prisma.refreshSession.count({
    where: { userId: firstUser!.id },
  });

  // Second Google login: should reuse existing user
  const secondResponse = await request(app)
    .post("/api/auth/google")
    .send({ idToken: "mock-google-id-token" });

  expect(secondResponse.statusCode).toBe(200);
  expect(secondResponse.body.success).toBe(true);
  expect(secondResponse.body.data.user.id).toBe(firstUser!.id);
  expect(secondResponse.body.data.user.email).toBe(existingGoogleEmail);

  // Verify no duplicate users
  const usersAfter = await prisma.user.count({
    where: { email: existingGoogleEmail },
  });

  expect(usersAfter).toBe(usersBefore);

  // Verify no duplicate Google accounts
  const accountsAfter = await prisma.oAuthAccount.count({
    where: {
      provider: "GOOGLE",
      providerAccountId: googleId,
    },
  });

  expect(accountsAfter).toBe(accountsBefore);

  // A new refresh session should be created
  const sessionsAfter = await prisma.refreshSession.count({
    where: { userId: firstUser!.id },
  });

  expect(sessionsAfter).toBe(sessionsBefore + 1);
});


it("rejects Google login when the email belongs to an existing account", async () => {
  // 1. Create a normal email/password account
  const registerResponse = await request(app)
    .post("/api/auth/register")
    .send({
      name: "Existing Email User",
      email: googleConflictEmail,
      password: "StrongPassword123!",
    });

  expect(registerResponse.statusCode).toBe(201);

  // 2. Mock Google returning the same email
  vi.mocked(verifyGoogleIdToken).mockResolvedValue({
    googleId: `google-conflict-${randomUUID()}`,
    email: googleConflictEmail,
    name: "Google Conflict User",
    emailVerified: true,
  });

  // 3. Attempt Google login
  const googleResponse = await request(app)
    .post("/api/auth/google")
    .send({
      idToken: "mock-google-id-token",
    });

  // 4. Verify the conflict response
  expect(googleResponse.statusCode).toBe(409);
  expect(googleResponse.body.success).toBe(false);

  expect(googleResponse.body.message).toBe(
    "An account with this email already exists. Sign in using your existing method."
  );

  // 5. Verify the existing account was not modified
  const savedUser = await prisma.user.findUnique({
    where: { email: googleConflictEmail },
    include: { accounts: true },
  });

  expect(savedUser).not.toBeNull();
  expect(savedUser!.passwordHash).not.toBeNull();
  expect(savedUser!.accounts).toHaveLength(0);

  // 6. Verify no Google account was created
  const googleAccounts = await prisma.oAuthAccount.count({
    where: {
      provider: "GOOGLE",
      providerAccountId: `google-conflict-${"unused"}`,
    },
  });

  expect(googleAccounts).toBe(0);
});


it("rejects Google login when Google token verification fails", async () => {
  // Simulate Google rejecting an invalid ID token
  vi.mocked(verifyGoogleIdToken).mockRejectedValue(
    new Error("Invalid Google account claims")
  );

  const response = await request(app)
    .post("/api/auth/google")
    .send({
      idToken: "invalid-google-id-token",
    });

  // Verify rejection
  expect(response.statusCode).toBe(500);
  expect(response.body.success).toBe(false);

  // No user should be created
  const users = await prisma.user.count({
    where: {
      email: "invalid-google-user@pickcart.test",
    },
  });

  expect(users).toBe(0);

  // No OAuth account should be created
  const accounts = await prisma.oAuthAccount.count({
    where: {
      provider: "GOOGLE",
      providerAccountId: "invalid-google-id",
    },
  });

  expect(accounts).toBe(0);
});



});

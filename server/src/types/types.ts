

export type RequestMetadata = {
  useragent?: string;
  ipAddress?: string;
};

export type SessionMetadata = {
  userAgent?: string;
  ipAddress?: string;
};

export type SafeUser = {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER" | "ADMIN";
  emailVerified: boolean;
};
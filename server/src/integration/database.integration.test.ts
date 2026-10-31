import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";

describe("Database integration", () => {
  beforeAll(async () => {
    await prisma.$connect;
  });

  afterAll(async () => {
    await prisma.$disconnect;
  });

  it("connects to the PickCart test database", async () => {
    const result = await prisma.$queryRaw<{ database_name: string }[]>`
    SELECT current_database()::text AS database_name
  `;

    expect(result).toHaveLength(1);
    expect(result[0].database_name).toBe("neondb");
    expect(process.env.NODE_ENV).toBe("test");
  });
});

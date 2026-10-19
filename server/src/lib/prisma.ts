import 'dotenv/config'
import { PrismaClient } from "../../generated/prisma/client.js";
import { PrismaNeon } from '@prisma/adapter-neon'
import { env } from '../Config/env.js';

const adapter = new PrismaNeon({
  connectionString: env.DATABASE_URL!,
})

export const prisma = new PrismaClient({ adapter })
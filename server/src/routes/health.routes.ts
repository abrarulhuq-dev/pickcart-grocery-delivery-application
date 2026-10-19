
import { Router, Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";

const router = Router();

router.get("/", (_req : Request, res : Response) => {
  res.status(200).json({
    success: true,
    message: "E-commerce server API is running"
  });
});

router.get("/ready", async (_req : Request, res : Response, next : NextFunction ) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "API and database are ready"
    });
  } catch (error) {
    next(error);
  }
});

export default router;

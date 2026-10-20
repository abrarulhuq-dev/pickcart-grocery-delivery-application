import app from "./app.js";
import { env } from "./Config/env.js";
import { prisma } from "./lib/prisma.js";

async function startServer() {
  try {
    await prisma.$connect();

    console.log("Database connected");

    const server = app.listen(env.PORT, () => {
      console.log(`Server API running at http://localhost:${env.PORT}`);
    });

    // Graceful shutdown function
    const shutdown = (signal: string) => {
      console.log(`${signal} received. Shutting down...`);

      server.close(() => {
        void prisma.$disconnect().finally(() => {
          process.exit(0); // Exit the process
        });
      });
    };

    // Handle SIGINT (Ctrl+C)
    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));

    server.on("error", (error) => {
      console.error("Server error:", error);
      process.exit(1); // Exit the process with an error code
    }); // Handle server errors
  } catch (err) {
    console.error("Failed to start the server:", err);
    await prisma.$disconnect();
    process.exit(1); // Exit the process with an error code
  }
}

void startServer();

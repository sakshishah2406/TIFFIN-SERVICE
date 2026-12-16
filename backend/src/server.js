import "dotenv/config";
import cors from "cors";
import express from "express";
import { connectDatabase, disconnectDatabase, prisma } from "./config/db.js";
import { prismaErrorHandler } from "./utils/asyncHandler.js";
import { authRouter } from "./routes/auth.js";
import { providersRouter } from "./routes/providers.js";
import { subscriptionsRouter } from "./routes/subscriptions.js";
import { deliveriesRouter } from "./routes/deliveries.js";
import { accountRouter } from "./routes/account.js";
import { complaintsRouter } from "./routes/complaints.js";
import { cronRouter } from "./routes/cron.js";
import { adminRouter } from "./routes/admin.js";

export function createApp() {
  const app = express();
  app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:5173" }));
  app.use(express.json());

  app.get("/api/health", async (_req, res, next) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        ok: true,
        service: "dabba-api",
        mode: "prisma",
        database: "connected",
        time: new Date().toISOString(),
      });
    } catch (error) {
      next(error);
    }
  });

  app.use("/api/auth", authRouter());
  app.use("/api/providers", providersRouter());
  app.use("/api/subscriptions", subscriptionsRouter());
  app.use("/api/deliveries", deliveriesRouter());
  app.use("/api/account", accountRouter());
  app.use("/api/complaints", complaintsRouter());
  app.use("/api/cron", cronRouter());
  app.use("/api/admin", adminRouter());

  app.use(prismaErrorHandler);
  return app;
}

export async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 5000;

  await connectDatabase();

  const server = app.listen(port, () => {
    console.log(`Dabba API running on http://localhost:${port} (Prisma + PostgreSQL)`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received. Closing database connection.`);
    server.close();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  return server;
}

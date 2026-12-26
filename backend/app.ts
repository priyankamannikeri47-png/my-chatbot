import express from "express";
import { errorHandler } from "./middleware/errorHandler.ts";
import { authRouter } from "./routes/authRoutes.ts";
import { chatRouter } from "./routes/chatRoutes.ts";
import { conversationRouter } from "./routes/conversationRoutes.ts";
import { healthRouter } from "./routes/healthRoutes.ts";
import { integrationsRouter } from "./routes/integrationRoutes.ts";
import { knowledgeRouter } from "./routes/knowledgeRoutes.ts";
import { toolsRouter } from "./routes/toolsRoutes.ts";

export function createBackendApp() {
  const app = express();

  app.disable("x-powered-by");

  // Basic security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });

  app.use(express.json({ limit: "12mb" }));

  // Modular API routes
  app.use("/api", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/chat", chatRouter);
  app.use("/api/conversations", conversationRouter);
  app.use("/api/knowledge", knowledgeRouter);
  app.use("/api/tools", toolsRouter);
  app.use("/api/integrations", integrationsRouter);

  // Explicit 404 for unknown API paths
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  app.use(errorHandler);

  return app;
}

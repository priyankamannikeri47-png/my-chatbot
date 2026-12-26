import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { createBackendApp } from "./backend/app.ts";
import { env } from "./backend/config/env.ts";

async function startServer() {
  const app = createBackendApp();
  const rootDir = process.cwd();
  const distDir = path.resolve(rootDir, "dist");

  if (env.isProduction && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(env.port, "0.0.0.0", () => {
    console.log(`AIVO AI server running on http://0.0.0.0:${env.port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start AIVO AI server:", err);
  process.exit(1);
});

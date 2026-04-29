import "dotenv/config";
import express, { Response, NextFunction } from "express";
import type { Request } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "node:http";
import { storage } from "./storage";
import { seedAll } from "./seed";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        const summary = JSON.stringify(capturedJsonResponse);
        logLine += ` :: ${summary.length > 200 ? summary.slice(0, 200) + "…" : summary}`;
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Seed any tables that are still empty (per-table independent checks).
  // User-deleted data is never re-created on subsequent boots.
  try {
    const seeded = seedAll();
    const seededWhat = Object.entries(seeded).filter(([, v]) => v).map(([k]) => k).join(", ") || "nothing";
    log(`seed pass: ${seededWhat}`);
  } catch (err) {
    console.error("Seed error:", err);
  }

  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    console.error("Internal Server Error:", err);

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const port = parseInt(process.env.PORT || "4005", 10);
const host = "0.0.0.0";

httpServer.listen(
  {
    port,
    host,
  },
  () => {
    log(`serving on ${host}:${port}`);
  }
);

  // Graceful shutdown — important for systemd / pm2 / docker.
  const shutdown = (signal: string) => {
    log(`received ${signal}, shutting down…`);
    let closedTimer: NodeJS.Timeout | undefined;
    httpServer.close(() => {
      if (closedTimer) clearTimeout(closedTimer);
      try { storage.closeDb(); } catch { /* ignore */ }
      log("shutdown complete");
      process.exit(0);
    });
    // Force-exit after 10s if connections hang.
    closedTimer = setTimeout(() => {
      log("forced shutdown");
      try { storage.closeDb(); } catch { /* ignore */ }
      process.exit(1);
    }, 10_000);
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
})();

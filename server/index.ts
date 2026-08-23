import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { createServer } from "http";
import { processStripeWebhook } from "./webhookHandlers";
import { getStripeSync } from "./stripeClient";
import { runMigrations } from "stripe-replit-sync";
import fs from "fs";
import path from "path";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// Register Stripe webhook route BEFORE express.json() so rawBody capture works cleanly
// We rely on the rawBody stored in the verify callback below for signature verification
app.post(
  "/api/stripe/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const signature = req.headers["stripe-signature"];
    if (!signature) return res.status(400).json({ error: "Missing stripe-signature" });
    try {
      const sig = Array.isArray(signature) ? signature[0] : signature;
      await processStripeWebhook(req.body as Buffer, sig);
      res.json({ received: true });
    } catch (err: any) {
      console.error("Stripe webhook error:", err.message);
      res.status(400).json({ error: "Webhook processing failed" });
    }
  }
);

app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));

// Dependency-free health check for the hosting platform — deliberately
// registered before everything else so it never waits on the DB or Stripe.
app.get("/healthz", (_req, res) => res.status(200).send("ok"));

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
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      log(logLine);
    }
  });

  next();
});

// In production: serve static files immediately (synchronous) so the server
// can respond to health checks as soon as it starts listening.
// API routes are registered below and slot in before the SPA catch-all because
// express.static only matches real files (passes through for /api/* paths).
const port = parseInt(process.env.PORT || "5000", 10);

if (process.env.NODE_ENV === "production") {
  const distPath = path.resolve(__dirname, "public");
  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));
  }
}

// Start listening immediately so health checks pass on first contact
httpServer.listen(
  {
    port,
    host: "0.0.0.0",
  },
  () => {
    log(`serving on port ${port}`);
  },
);

(async () => {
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

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    // SPA catch-all: serve index.html for any unmatched route
    const distPath = path.resolve(__dirname, "public");
    app.use("/{*path}", (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distPath, "index.html"));
    });
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // Initialize Stripe schema + managed webhook in background (non-blocking)
  (async () => {
    try {
      const databaseUrl = process.env.DATABASE_URL!;
      await runMigrations({ databaseUrl });
      const stripeSync = await getStripeSync();
      const webhookBaseUrl = `https://${process.env.REPLIT_DOMAINS?.split(",")[0] || "localhost:5000"}`;
      await stripeSync.findOrCreateManagedWebhook(`${webhookBaseUrl}/api/stripe/webhook`);
      stripeSync.syncBackfill()
        .then(() => log("Stripe data sync complete"))
        .catch((err: any) => log(`Stripe sync error: ${err?.message}`));
      log("Stripe initialized");
    } catch (err: any) {
      log(`Stripe init error (non-fatal): ${err?.message}`);
    }
  })();
})();

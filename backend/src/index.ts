import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { AIOrchestrator } from "./ai/orchestrator";
import { GroqProvider } from "./ai/providers/groqProvider";
import { LocalHeuristicProvider } from "./ai/providers/localProvider";
import { OpenRouterProvider } from "./ai/providers/openrouterProvider";
import { errorHandler } from "./middleware/security";
import { BETA_PLAN_ID, BETA_PRICE_MXN, StubPaymentProvider } from "./payments/payments";
import { createAnalyzeRouter } from "./routes/analyze";

dotenv.config();

const app = express();
const PORT = Number(process.env["PORT"] ?? 3001);
const FRONTEND_URL = process.env["FRONTEND_URL"] ?? "http://localhost:5173";

// Seguridad base
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: (origin, cb) => {
      const allowed = new Set([
        FRONTEND_URL,
        "http://localhost:5173",
        "http://localhost:4173",
        "http://127.0.0.1:5173",
      ]);
      if (!origin || allowed.has(origin)) cb(null, true);
      else cb(new Error("CORS bloqueado"));
    },
  })
);
app.use(express.json({ limit: "2mb" }));

// Rate limiting: general + estricto para análisis
const generalLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 300, standardHeaders: true, legacyHeaders: false });
const analyzeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo." },
});
app.use("/api/", generalLimiter);

// Proveedores IA: Groq (principal) → OpenRouter (respaldo restringido) → heurístico local
const groq = new GroqProvider();
const openrouter = new OpenRouterProvider();
const local = new LocalHeuristicProvider();
const orchestrator = new AIOrchestrator([groq, openrouter, local]);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "revenue-scanner", time: new Date().toISOString() });
});

// Config pública (sin secrets): el frontend muestra el modo de análisis.
app.get("/api/config", (_req, res) => {
  res.json({
    groqConfigured: groq.isConfigured(),
    openrouterConfigured: openrouter.isConfigured(),
    localFallbackEnabled: local.isConfigured(),
    maxInputChars: 200_000,
    betaPriceMXN: BETA_PRICE_MXN,
    betaPlanId: BETA_PLAN_ID,
  });
});

app.use("/api/analyze", analyzeLimiter, createAnalyzeRouter(orchestrator, [groq, openrouter, local]));

// Pagos (abstracción desacoplada)
const payments = new StubPaymentProvider();
app.post("/api/payments/create-checkout", async (req, res) => {
  try {
    const planId = typeof req.body?.planId === "string" ? req.body.planId : BETA_PLAN_ID;
    const email = typeof req.body?.email === "string" ? req.body.email.slice(0, 120) : undefined;
    const out = await payments.createCheckout({ planId, email });
    res.json(out);
  } catch {
    res.status(400).json({ error: "Plan no válido." });
  }
});

// 404 API
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Recurso no encontrado." });
});

// Manejo seguro de errores (al final)
app.use(errorHandler);

if (require.main === module) {
  app.listen(PORT, () => {
    // Log intencionalmente mínimo: nunca imprimir conversaciones ni secrets.
    console.log(`Revenue Scanner API en puerto ${PORT}`);
    console.log(`Proveedores disponibles: ${orchestrator.availableProviders().join(", ") || "ninguno"}`);
  });
}

export default app;

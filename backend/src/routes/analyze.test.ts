// Tests de la API /api/analyze contra la app REAL (src/index.ts).
// Hermeticidad: dummy keys no vacías (dotenv nunca las pisa), fetch global
// bloqueado (los providers no pueden salir a red; el cliente usa node:http),
// imports dinámicos con vi.resetModules. Sin Groq/OpenRouter/Internet.

import http from "node:http";
import type { Express } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AIOrchestrator } from "../ai/orchestrator";
import type { AIProvider, AnalysisResult } from "../ai/types";
import { errorHandler } from "../middleware/security";
import { createAnalyzeRouter } from "./analyze";

const DUMMY_KEY = "test-dummy-key-sin-secreto-0123456789";

function baseEnv(extra: Record<string, string> = {}): void {
  vi.stubEnv("GROQ_API_KEY", DUMMY_KEY);
  vi.stubEnv("OPENROUTER_API_KEY", DUMMY_KEY);
  vi.stubEnv("OPENROUTER_MODEL", "modelo-no-aprobado-en-tests");
  vi.stubEnv("ALLOW_LOCAL_FALLBACK", "true");
  for (const [k, v] of Object.entries(extra)) vi.stubEnv(k, v);
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("red deshabilitada en tests");
    })
  );
}

async function loadRealApp(extraEnv: Record<string, string> = {}): Promise<Express> {
  vi.resetModules();
  baseEnv(extraEnv);
  const mod = await import("../index");
  return mod.default as Express;
}

async function listen(
  app: Express
): Promise<{ url: string; close: () => Promise<void> }> {
  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  const addr = server.address();
  const port = typeof addr === "object" && addr ? addr.port : 0;
  return {
    url: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((res, rej) => server.close((e) => (e ? rej(e) : res()))),
  };
}

function postJson(
  url: string,
  path: string,
  body: unknown
): Promise<{ status: number; json: unknown }> {
  const data = typeof body === "string" ? body : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      url + path,
      { method: "POST", headers: { "Content-Type": "application/json" } },
      (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          let json: unknown = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode ?? 0, json });
        });
      }
    );
    req.on("error", reject);
    req.write(data);
    req.end();
  });
}

function get(url: string, path: string): Promise<{ status: number; json: unknown }> {
  return new Promise((resolve, reject) => {
    http
      .get(url + path, (res) => {
        let raw = "";
        res.on("data", (c) => (raw += c));
        res.on("end", () => {
          let json: unknown = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode ?? 0, json });
        });
      })
      .on("error", reject);
  });
}

const COMMERCIAL =
  "12/08/2026, 10:35 - Juan: Hola, ¿cuánto cuesta?\n" +
  "12/08/2026, 10:36 - Empresa: Son $500\n" +
  "12/08/2026, 10:37 - Juan: ¿Tienen disponible? Me interesa comprar";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("POST /api/analyze válido", () => {
  it("200 con contrato { result, meta }", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postJson(url, "/api/analyze", { text: COMMERCIAL });
      expect(status).toBe(200);
      const body = json as Record<string, unknown>;
      expect(body).toHaveProperty("result");
      expect(body).toHaveProperty("meta");
      const result = body["result"] as Record<string, unknown>;
      expect(Array.isArray(result["opportunities"])).toBe(true);
      const meta = body["meta"] as Record<string, unknown>;
      expect(typeof meta["messagesParsed"]).toBe("number");
      expect(typeof meta["piiReplacements"]).toBe("number");
    } finally {
      await close();
    }
  });
});

describe("entradas inválidas", () => {
  it("POST sin body → 400 con error", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postJson(url, "/api/analyze", "");
      expect(status).toBe(400);
      expect(typeof (json as Record<string, unknown>)["error"]).toBe("string");
    } finally {
      await close();
    }
  });

  it('{ text: "" } → 400', async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postJson(url, "/api/analyze", { text: "" });
      expect(status).toBe(400);
      expect(typeof (json as Record<string, unknown>)["error"]).toBe("string");
    } finally {
      await close();
    }
  });

  it("payload sobre el límite real (200001 chars) → 400 de tamaño", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postJson(url, "/api/analyze", {
        text: "x".repeat(200001),
      });
      expect(status).toBe(400);
      expect(String((json as Record<string, unknown>)["error"])).toMatch(/grande/);
    } finally {
      await close();
    }
  });

  it("campo format no soportado se ignora (no existe tal parámetro)", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postJson(url, "/api/analyze", {
        text: COMMERCIAL,
        format: "pdf",
      });
      expect(status).toBe(200);
      expect((json as Record<string, unknown>)).toHaveProperty("result");
    } finally {
      await close();
    }
  });
});

describe("métodos y errores", () => {
  it("GET /api/analyze → 404 JSON (comportamiento actual)", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await get(url, "/api/analyze");
      expect(status).toBe(404);
      expect(typeof (json as Record<string, unknown>)["error"]).toBe("string");
    } finally {
      await close();
    }
  });

  it("pipeline agotado → 503 sin leakage (ni PII, ni traces, ni secretos)", async () => {
    const app = await loadRealApp({ ALLOW_LOCAL_FALLBACK: "false" });
    const { url, close } = await listen(app);
    try {
      const pii =
        "12/08/2026, 10:35 - Juan Pérez: Hola, mi correo es juan@test.com y mi tel 5512345678\n" +
        "12/08/2026, 10:36 - Empresa: Hola Juan, cuesta $4,500";
      const { status, json } = await postJson(url, "/api/analyze", { text: pii });
      expect(status).toBe(503);
      const body = JSON.stringify(json);
      expect(typeof (json as Record<string, unknown>)["error"]).toBe("string");
      expect(body).not.toContain("juan@test.com");
      expect(body).not.toContain("5512345678");
      expect(body).not.toContain("Juan Pérez");
      expect(body).not.toMatch(/\n\s*at\s+/);
      expect(body).not.toContain("test-dummy-key");
    } finally {
      await close();
    }
  });

  it("sin señales → 200 con resultado vacío (contención, no error)", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postJson(url, "/api/analyze", {
        text: "12/08/2026, 10:35 - Ana: Hola como estas\n12/08/2026, 10:36 - Luis: Bien y tu\n12/08/2026, 10:37 - Ana: Todo bien por aqui",
      });
      expect(status).toBe(200);
      const result = (json as Record<string, unknown>)["result"] as Record<string, unknown>;
      expect(result["opportunities"]).toEqual([]);
    } finally {
      await close();
    }
  });
});

describe("stateless básico", () => {
  it("dos requests independientes no se contaminan", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const casual =
        "12/08/2026, 10:35 - Ana: Hola como estas\n12/08/2026, 10:36 - Luis: Bien y tu\n12/08/2026, 10:37 - Ana: Todo bien por aqui";
      const [a, b] = await Promise.all([
        postJson(url, "/api/analyze", { text: COMMERCIAL }),
        postJson(url, "/api/analyze", { text: casual }),
      ]);
      expect(a.status).toBe(200);
      expect(b.status).toBe(200);
      const ra = (a.json as Record<string, unknown>)["result"] as Record<string, unknown>;
      const rb = (b.json as Record<string, unknown>)["result"] as Record<string, unknown>;
      expect((ra["summary"] as Record<string, number>)["total"]).toBeGreaterThan(0);
      expect((rb["summary"] as Record<string, number>)["total"]).toBe(0);
    } finally {
      await close();
    }
  });
});

describe("payload hacia el orchestrator (harness con router real)", () => {
  it("el provider recibe la representación del pipeline, nunca el original", async () => {
    const received: string[] = [];
    const recording: AIProvider = {
      name: "recording",
      isConfigured: () => true,
      analyzeConversation: async (conversation: string) => {
        received.push(conversation);
        return {
          opportunities: [],
          summary: { high: 0, medium: 0, low: 0, total: 0 },
          analyzedAt: new Date().toISOString(),
          provider: "recording",
        } as AnalysisResult;
      },
    };
    const express = (await import("express")).default;
    const app = express();
    app.use(express.json({ limit: "2mb" }));
    app.use("/api/analyze", createAnalyzeRouter(new AIOrchestrator([recording]), [recording]));
    app.use(errorHandler);
    const { url, close } = await listen(app);
    try {
      const original =
        "12/08/2026, 10:35 - Juan Pérez: Hola, mi correo es juan@test.com\n" +
        "12/08/2026, 10:36 - Empresa: Son $500, mi CLABE es 012345678901234567";
      const { status } = await postJson(url, "/api/analyze", { text: original });
      expect(status).toBe(200);
      expect(received).toHaveLength(1);
      const payload = received[0] ?? "";
      // Representación del pipeline: formato parser + tokens del scrubber.
      expect(payload).toMatch(/^\[.*\] .+: /m);
      expect(payload).toContain("[EMAIL]");
      expect(payload).toContain("[ACCOUNT]");
      expect(payload).toContain("Cliente 1");
      // Nunca el original.
      expect(payload).not.toContain("juan@test.com");
      expect(payload).not.toContain("012345678901234567");
      expect(payload).not.toContain("Juan Pérez");
    } finally {
      await close();
    }
  });
});

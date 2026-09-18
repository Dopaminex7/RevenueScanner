// Tests del rate-limit contra la app REAL con su configuración de producción.
// Archivo aislado: el limiter vive en memoria del módulo y Vitest aísla por
// archivo, así que este contador no interfiere con analyze.test.ts.
// Hermeticidad: dummy keys (dotenv no las pisa), fetch bloqueado, sin red.

import http from "node:http";
import type { Express } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

const DUMMY_KEY = "test-dummy-key-sin-secreto-0123456789";

async function loadRealApp(): Promise<Express> {
  vi.resetModules();
  vi.stubEnv("GROQ_API_KEY", DUMMY_KEY);
  vi.stubEnv("OPENROUTER_API_KEY", DUMMY_KEY);
  vi.stubEnv("OPENROUTER_MODEL", "modelo-no-aprobado-en-tests");
  vi.stubEnv("ALLOW_LOCAL_FALLBACK", "true");
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new Error("red deshabilitada en tests");
    })
  );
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

function postAnalyze(
  url: string,
  text: string
): Promise<{ status: number; json: unknown; headers: http.IncomingHttpHeaders }> {
  return new Promise((resolve, reject) => {
    const req = http.request(
      url + "/api/analyze",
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
          resolve({ status: res.statusCode ?? 0, json, headers: res.headers });
        });
      }
    );
    req.on("error", reject);
    req.write(JSON.stringify({ text }));
    req.end();
  });
}

const SMALL =
  "12/08/2026, 10:35 - Juan: Hola, ¿cuánto cuesta?\n12/08/2026, 10:36 - Empresa: Son $500";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("rate limit de /api/analyze (límite real: 30)", () => {
  it("30 requests permitidos y el 31 → 429 con contrato de error", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      let firstLimit: unknown = null;
      for (let i = 0; i < 30; i++) {
        const r = await postAnalyze(url, SMALL);
        expect(r.status).toBe(200);
        if (i === 0) firstLimit = r.headers["ratelimit-limit"];
      }
      // Header estándar presente por standardHeaders:true.
      expect(String(firstLimit)).toBe("30");
      const over = await postAnalyze(url, SMALL);
      expect(over.status).toBe(429);
      expect(typeof (over.json as Record<string, unknown>)["error"]).toBe("string");
      // El 429 se rechaza antes del pipeline: sin result ni meta.
      expect((over.json as Record<string, unknown>)).not.toHaveProperty("result");
      expect((over.json as Record<string, unknown>)).not.toHaveProperty("meta");
    } finally {
      await close();
    }
  }, 60000);

  it("import limpio → contador reiniciado", async () => {
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const r = await postAnalyze(url, SMALL);
      expect(r.status).toBe(200);
    } finally {
      await close();
    }
  });
});

// Tests del orden efectivo de providers configurado en producción.
// Estrategia: app REAL (src/index.ts) + fetch mockeado que discrimina por URL.
// Si Groq responde, el resultado es "groq" (es el primero); si Groq falla,
// responde OpenRouter; si ambos fallan, el heurístico local. El orden se
// demuestra por comportamiento observable, sin acoplarse a internos.

import http from "node:http";
import type { Express } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";

const DUMMY_KEY = "test-dummy-key-sin-secreto-0123456789";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

const VALID_CONTENT = '{"opportunities": []}';

function mockFetchByUrl(
  handler: (url: string) => { ok: boolean; status: number; content: string }
): { calls: string[] } {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: unknown) => {
      calls.push(String(url));
      const h = handler(String(url));
      return {
        ok: h.ok,
        status: h.status,
        json: async () => ({ choices: [{ message: { content: h.content } }] }),
      } as unknown as Response;
    })
  );
  return { calls };
}

async function loadRealApp(): Promise<Express> {
  vi.resetModules();
  vi.stubEnv("GROQ_API_KEY", DUMMY_KEY);
  vi.stubEnv("OPENROUTER_API_KEY", DUMMY_KEY);
  vi.stubEnv("OPENROUTER_MODEL", "meta-llama/llama-3.3-70b-instruct");
  vi.stubEnv("ALLOW_LOCAL_FALLBACK", "true");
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

function postAnalyze(url: string, text: string): Promise<{ status: number; json: unknown }> {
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
          resolve({ status: res.statusCode ?? 0, json });
        });
      }
    );
    req.on("error", reject);
    req.write(JSON.stringify({ text }));
    req.end();
  });
}

const COMMERCIAL =
  "12/08/2026, 10:35 - Juan: Hola, ¿cuánto cuesta?\n" +
  "12/08/2026, 10:36 - Empresa: Son $500\n" +
  "12/08/2026, 10:37 - Juan: ¿Tienen disponible? Me interesa comprar";

function providerOf(json: unknown): string {
  return ((json as Record<string, unknown>)["result"] as Record<string, unknown>)[
    "provider"
  ] as string;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("orden efectivo Groq → OpenRouter → local", () => {
  it("Groq sano responde primero (OpenRouter ni se intenta)", async () => {
    const { calls } = mockFetchByUrl(() => ({ ok: true, status: 200, content: VALID_CONTENT }));
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postAnalyze(url, COMMERCIAL);
      expect(status).toBe(200);
      expect(providerOf(json)).toBe("groq");
      expect(calls.filter((c) => c === GROQ_URL).length).toBeGreaterThan(0);
      expect(calls.filter((c) => c === OPENROUTER_URL)).toHaveLength(0);
    } finally {
      await close();
    }
  });

  it("Groq caído → responde OpenRouter (segundo en la cadena)", async () => {
    const { calls } = mockFetchByUrl((u) =>
      u === GROQ_URL
        ? { ok: false, status: 500, content: "" }
        : { ok: true, status: 200, content: VALID_CONTENT }
    );
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postAnalyze(url, COMMERCIAL);
      expect(status).toBe(200);
      expect(providerOf(json)).toBe("openrouter");
      expect(calls.filter((c) => c === GROQ_URL).length).toBeGreaterThan(0);
      expect(calls.filter((c) => c === OPENROUTER_URL).length).toBeGreaterThan(0);
    } finally {
      await close();
    }
  });

  it("ambos externos caídos → heurístico local (último)", async () => {
    mockFetchByUrl(() => ({ ok: false, status: 503, content: "" }));
    const app = await loadRealApp();
    const { url, close } = await listen(app);
    try {
      const { status, json } = await postAnalyze(url, COMMERCIAL);
      expect(status).toBe(200);
      expect(providerOf(json)).toBe("local-heuristic");
    } finally {
      await close();
    }
  });
});

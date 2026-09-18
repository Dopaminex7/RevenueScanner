// Tests de la cola de parseo de providers reales:
// HTTP response → extractJson → validateAnalysisResult → resultado/fallback.
// GroqProvider y OpenRouterProvider de producción con dummy keys y fetch
// mockeado (cero red). No duplica los tests del validator (aquí se prueba la
// integración dentro de cada provider).

import { afterEach, describe, expect, it, vi } from "vitest";
import { GroqProvider } from "./groqProvider";
import { OpenRouterProvider } from "./openrouterProvider";

const DUMMY_KEY = "test-dummy-key-sin-secreto-0123456789";

const VALID_CONTENT = JSON.stringify({
  opportunities: [
    {
      clientLabel: "Cliente 1",
      priority: "high",
      type: "high_intent",
      intent: 0.8,
      reason: "Señales claras de intención de compra en la conversación.",
      lastInteraction: "hoy",
      recommendedAction: "follow_up",
      suggestedMessage: "Hola, ¿te ayudo a coordinar tu compra?",
    },
  ],
});

function mockFetch(content: string | null, ok = true, status = 200): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok,
      status,
      json: async () => ({ choices: [{ message: { content } }] }),
    })) as unknown as typeof fetch
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GroqProvider: cola de parseo", () => {
  it("JSON válido con shape válida → resultado normalizado", async () => {
    mockFetch(VALID_CONTENT);
    const r = await new GroqProvider(DUMMY_KEY, "test-model").analyzeConversation("texto");
    expect(r.provider).toBe("groq");
    expect(r.summary).toEqual({ high: 1, medium: 0, low: 0, total: 1 });
    expect(r.opportunities[0]?.clientLabel).toBe("Cliente 1");
  });

  it("JSON malformado → lanza (el orchestrator hace fallback)", async () => {
    mockFetch("esto no es JSON ni de lejos");
    await expect(
      new GroqProvider(DUMMY_KEY, "test-model").analyzeConversation("texto")
    ).rejects.toThrow();
  });

  it("JSON válido incompatible → resultado vacío válido", async () => {
    mockFetch('{"nada": "que ver"}');
    const r = await new GroqProvider(DUMMY_KEY, "test-model").analyzeConversation("texto");
    expect(r.summary).toEqual({ high: 0, medium: 0, low: 0, total: 0 });
    expect(r.opportunities).toEqual([]);
  });

  it("JSON envuelto en markdown → se extrae igual", async () => {
    mockFetch("```json\n" + VALID_CONTENT + "\n```");
    const r = await new GroqProvider(DUMMY_KEY, "test-model").analyzeConversation("texto");
    expect(r.summary.total).toBe(1);
  });

  it("respuesta vacía → lanza", async () => {
    mockFetch("");
    await expect(
      new GroqProvider(DUMMY_KEY, "test-model").analyzeConversation("texto")
    ).rejects.toThrow();
  });
});

describe("OpenRouterProvider: cola de parseo", () => {
  it("JSON válido con shape válida → resultado normalizado", async () => {
    mockFetch(VALID_CONTENT);
    const r = await new OpenRouterProvider(
      DUMMY_KEY,
      "meta-llama/llama-3.3-70b-instruct"
    ).analyzeConversation("texto");
    expect(r.provider).toBe("openrouter");
    expect(r.summary.total).toBe(1);
  });

  it("JSON malformado → lanza (el orchestrator hace fallback)", async () => {
    mockFetch("basura sin llaves");
    await expect(
      new OpenRouterProvider(DUMMY_KEY, "meta-llama/llama-3.3-70b-instruct").analyzeConversation(
        "texto"
      )
    ).rejects.toThrow();
  });
});

// Tests del AI Orchestrator: orden, retry, fallback y passthrough.
// Stubs en-archivo con la interfaz AIProvider real. Cero red, cero .env:
// este módulo no lee process.env ni hace fetch (solo los providers reales).

import { describe, expect, it } from "vitest";
import { AIOrchestrator, ProviderUnavailableError } from "./orchestrator";
import type { AIProvider, AnalysisResult } from "./types";
import { LocalHeuristicProvider } from "./providers/localProvider";
import { extractJson, validateAnalysisResult } from "../lib/validator";

function okResult(provider: string): AnalysisResult {
  return {
    opportunities: [
      {
        id: "opp-1",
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
    summary: { high: 1, medium: 0, low: 0, total: 1 },
    analyzedAt: new Date().toISOString(),
    provider,
  };
}

function httpError(status: number, message: string): Error {
  return Object.assign(new Error(message), { status });
}

function timeoutError(): Error {
  const e = new Error("The operation was aborted");
  e.name = "AbortError";
  return e;
}

/** Stub con el orden de producción [groq, openrouter, local]; graba lo recibido. */
class StubProvider implements AIProvider {
  readonly calls: string[] = [];
  constructor(
    readonly name: string,
    private readonly run: (conversation: string) => Promise<AnalysisResult>,
    private readonly configured = true
  ) {}
  isConfigured(): boolean {
    return this.configured;
  }
  async analyzeConversation(conversation: string): Promise<AnalysisResult> {
    this.calls.push(conversation);
    return this.run(conversation);
  }
}

const fastOpts = { maxRetriesPerProvider: 1, retryDelayMs: 1 };

describe("provider principal", () => {
  it("Groq exitoso: el resultado válido llega al consumidor intacto", async () => {
    const groq = new StubProvider("groq", async () => okResult("groq"));
    const orch = new AIOrchestrator([groq], fastOpts);
    const r = await orch.analyze("conversación sanitizada");
    expect(r.provider).toBe("groq");
    expect(r.summary.total).toBe(1);
    expect(groq.calls).toEqual(["conversación sanitizada"]);
  });

  it("availableProviders respeta orden y filtra no configurados", () => {
    const orch = new AIOrchestrator(
      [
        new StubProvider("groq", async () => okResult("groq")),
        new StubProvider("openrouter", async () => okResult("openrouter"), false),
        new StubProvider("local-heuristic", async () => okResult("local-heuristic")),
      ],
      fastOpts
    );
    expect(orch.availableProviders()).toEqual(["groq", "local-heuristic"]);
  });
});

describe("fallback", () => {
  it("Groq HTTP 500 → reintenta una vez y pasa al siguiente provider", async () => {
    const groq = new StubProvider("groq", async () => {
      throw httpError(500, "Groq HTTP 500");
    });
    const openrouter = new StubProvider("openrouter", async () => okResult("openrouter"));
    const orch = new AIOrchestrator([groq, openrouter], fastOpts);
    const r = await orch.analyze("texto");
    expect(r.provider).toBe("openrouter");
    expect(groq.calls).toHaveLength(2); // intento + 1 retry
    expect(openrouter.calls).toHaveLength(1);
  });

  it("Groq HTTP 400 → sin retry, fallback directo", async () => {
    const groq = new StubProvider("groq", async () => {
      throw httpError(400, "Groq HTTP 400");
    });
    const openrouter = new StubProvider("openrouter", async () => okResult("openrouter"));
    const orch = new AIOrchestrator([groq, openrouter], fastOpts);
    const r = await orch.analyze("texto");
    expect(r.provider).toBe("openrouter");
    expect(groq.calls).toHaveLength(1);
  });

  it("provider no configurado se omite sin llamarlo", async () => {
    const openrouter = new StubProvider("openrouter", async () => okResult("openrouter"), false);
    const local = new StubProvider("local-heuristic", async () => okResult("local-heuristic"));
    const orch = new AIOrchestrator([openrouter, local], fastOpts);
    const r = await orch.analyze("texto");
    expect(r.provider).toBe("local-heuristic");
    expect(openrouter.calls).toHaveLength(0);
  });

  it("fallback local real mantiene el contrato", async () => {
    const groq = new StubProvider("groq", async () => {
      throw httpError(503, "Groq HTTP 503");
    });
    const local = new LocalHeuristicProvider(true);
    const orch = new AIOrchestrator([groq, local], fastOpts);
    // El heurístico exige conversación multilínea (mínimo 2 líneas), como en producción.
    const r = await orch.analyze(
      "Cliente: ¿cuánto cuesta?\nNegocio: Son $500\nCliente: ¿tienen disponible? me interesa comprar"
    );
    expect(r.provider).toBe("local-heuristic");
    expect(r.summary.total).toBeGreaterThan(0);
    expect(Array.isArray(r.opportunities)).toBe(true);
  });

  it("todos fallan → lanza el último error", async () => {
    const orch = new AIOrchestrator(
      [
        new StubProvider("groq", async () => {
          throw httpError(500, "boom-groq");
        }),
        new StubProvider("openrouter", async () => {
          throw httpError(502, "boom-openrouter");
        }),
      ],
      fastOpts
    );
    await expect(orch.analyze("texto")).rejects.toThrow("boom-openrouter");
  });

  it("sin providers configurados → ProviderUnavailableError", async () => {
    const orch = new AIOrchestrator(
      [new StubProvider("groq", async () => okResult("groq"), false)],
      fastOpts
    );
    await expect(orch.analyze("texto")).rejects.toBeInstanceOf(ProviderUnavailableError);
  });
});

describe("respuesta inválida del modelo", () => {
  it("JSON inparseable (vía validateAnalysisResult real) → fallback, no propaga basura", async () => {
    const flaky = new StubProvider("groq", async () => {
      // Imita la cola real de GroqProvider: extraer + validar antes de devolver.
      const parsed = extractJson("esto no es JSON { roto");
      return validateAnalysisResult(parsed, "groq");
    });
    const next = new StubProvider("openrouter", async () => okResult("openrouter"));
    const orch = new AIOrchestrator([flaky, next], fastOpts);
    const r = await orch.analyze("texto");
    expect(r.provider).toBe("openrouter");
    expect(flaky.calls.length).toBeGreaterThan(0);
  });

  it("estructura parseable pero vacía → resultado vacío válido (pass-through documentado)", async () => {
    const odd = new StubProvider("groq", async () =>
      validateAnalysisResult({ notTheContract: true }, "groq")
    );
    const orch = new AIOrchestrator([odd], fastOpts);
    const r = await orch.analyze("texto");
    expect(r.summary).toEqual({ high: 0, medium: 0, low: 0, total: 0 });
    expect(r.opportunities).toEqual([]);
  });
});

describe("timeout", () => {
  it("error tipo timeout → fallback sin esperar 30s reales", async () => {
    const groq = new StubProvider("groq", async () => {
      throw timeoutError();
    });
    const local = new StubProvider("local-heuristic", async () => okResult("local-heuristic"));
    const orch = new AIOrchestrator([groq, local], fastOpts);
    const r = await orch.analyze("texto");
    expect(r.provider).toBe("local-heuristic");
    expect(groq.calls).toHaveLength(2); // intento + 1 retry
  });
});

describe("seguridad del payload", () => {
  it("el orchestrator reenvía el texto sanitizado sin añadir nada (sin marker, IP, keys)", async () => {
    const ORIGINAL = "juan@test.com ORIGINAL_SECRET_MARKER +52 33 1234 5678";
    const sanitized = "conversación sanitizada con [EMAIL] y [PHONE]";
    const probe = new StubProvider("groq", async () => okResult("groq"));
    const orch = new AIOrchestrator([probe], fastOpts);
    await orch.analyze(sanitized);
    expect(probe.calls).toHaveLength(1);
    // Passthrough exacto: el provider recibe lo mismo que entró al orchestrator.
    expect(probe.calls[0]).toBe(sanitized);
    // El original (que el orchestrator nunca ve en producción) no puede filtrarse.
    expect(ORIGINAL).toContain("ORIGINAL_SECRET_MARKER"); // control: el negativo es significativo
    expect(probe.calls[0]).not.toContain("ORIGINAL_SECRET_MARKER");
    expect(probe.calls[0]).not.toContain("juan@test.com");
    expect(probe.calls[0]).not.toContain("+52 33 1234 5678");
  });
});

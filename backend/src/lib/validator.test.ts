// Tests del validador de respuestas IA: normalización y sanitización.
// Solo comportamiento público de validateAnalysisResult / extractJson.

import { describe, expect, it } from "vitest";
import { extractJson, validateAnalysisResult } from "./validator";

function validOpp(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    clientLabel: "Cliente 1",
    priority: "high",
    type: "abandoned_quote",
    intent: 0.82,
    reason: "Preguntó precio y disponibilidad con intención de compra.",
    lastInteraction: "hace 9 días",
    recommendedAction: "follow_up",
    suggestedMessage: "Hola, ¿sigues interesado en el producto?",
    ...overrides,
  };
}

describe("respuesta válida", () => {
  it("conserva una respuesta bien formada", () => {
    const r = validateAnalysisResult({ opportunities: [validOpp()] }, "groq");
    expect(r.opportunities).toHaveLength(1);
    expect(r.opportunities[0]).toMatchObject({
      id: "opp-1",
      clientLabel: "Cliente 1",
      priority: "high",
      type: "abandoned_quote",
      intent: 0.82,
      recommendedAction: "follow_up",
    });
    expect(r.summary).toEqual({ high: 1, medium: 0, low: 0, total: 1 });
    expect(r.provider).toBe("groq");
    expect(Number.isNaN(Date.parse(r.analyzedAt))).toBe(false);
  });

  it.each([
    ["high", "high_intent", "follow_up"],
    ["medium", "follow_up", "send_quote"],
    ["low", "reactivation", "reactivate"],
    ["high", "other_opportunity", "schedule"],
    ["low", "other_opportunity", "none"],
  ] as const)("enums válidos pasan intactos: %s %s %s", (priority, type, action) => {
    const r = validateAnalysisResult(
      { opportunities: [validOpp({ priority, type, recommendedAction: action })] },
      "groq"
    );
    expect(r.opportunities[0]).toMatchObject({ priority, type, recommendedAction: action });
  });
});

describe("enums inválidos → valores por defecto", () => {
  it("normaliza priority/type/action desconocidos", () => {
    const r = validateAnalysisResult(
      {
        opportunities: [
          validOpp({ priority: "critical", type: "admin", recommendedAction: "hack" }),
        ],
      },
      "groq"
    );
    expect(r.opportunities[0]).toMatchObject({
      priority: "medium",
      type: "other_opportunity",
      recommendedAction: "follow_up",
    });
  });
});

describe("intent (el contrato usa `intent`, no `intentScore`)", () => {
  it.each([
    [2, 1],
    [-1, 0],
    [0.823, 0.82],
    [0, 0],
    [1, 1],
  ])("fuera de rango o con decimales: %s → %s", (input, expected) => {
    const r = validateAnalysisResult({ opportunities: [validOpp({ intent: input })] }, "groq");
    expect(r.opportunities[0]?.intent).toBe(expected);
  });

  it.each([[NaN], [Infinity], [-Infinity], ["high"], [null], [undefined]])(
    "no numérico o no finito → 0.5: %s",
    (input) => {
      const r = validateAnalysisResult({ opportunities: [validOpp({ intent: input })] }, "groq");
      expect(r.opportunities[0]?.intent).toBe(0.5);
    }
  );
});

describe("límites de tamaño", () => {
  it("corta arrays de más de 10 oportunidades", () => {
    const many = Array.from({ length: 20 }, (_, i) =>
      validOpp({ clientLabel: `Cliente ${i + 1}` })
    );
    const r = validateAnalysisResult({ opportunities: many }, "groq");
    expect(r.opportunities).toHaveLength(10);
    expect(r.summary.total).toBe(10);
  });

  it("corta strings excesivamente largas a sus topes", () => {
    const r = validateAnalysisResult(
      {
        opportunities: [
          validOpp({
            clientLabel: "C".repeat(50),
            reason: "x".repeat(600),
            lastInteraction: "y".repeat(70),
            suggestedMessage: "z".repeat(900),
          }),
        ],
      },
      "groq"
    );
    const o = r.opportunities[0];
    expect(o?.clientLabel.length).toBeLessThanOrEqual(40);
    expect(o?.reason.length).toBeLessThanOrEqual(500);
    expect(o?.lastInteraction.length).toBeLessThanOrEqual(60);
    expect(o?.suggestedMessage.length).toBeLessThanOrEqual(800);
  });
});

describe("sanitización", () => {
  it("elimina HTML/script sin romper el texto", () => {
    const r = validateAnalysisResult(
      {
        opportunities: [
          validOpp({
            reason: "Preguntó <b>precio</b> y <script>alert(1)</script> disponibilidad real.",
            suggestedMessage: "Hola <img src=x onerror=alert(1)> ¿cómo estás?",
          }),
        ],
      },
      "groq"
    );
    const o = r.opportunities[0];
    expect(o?.reason).not.toMatch(/<[^>]*>/);
    expect(o?.suggestedMessage).not.toMatch(/<[^>]*>/);
    expect(o?.reason).toContain("precio");
  });
});

describe("tipos incorrectos", () => {
  it("usa fallbacks sin lanzar", () => {
    const r = validateAnalysisResult(
      {
        opportunities: [
          {
            clientLabel: 123,
            priority: 7,
            type: ["follow_up"],
            intent: "mucho",
            reason: 456,
            lastInteraction: null,
            recommendedAction: {},
            suggestedMessage: ["hola"],
          },
        ],
      },
      "groq"
    );
    // reason numérico → fallback largo (válido); suggestedMessage no-string → "" (se filtra).
    expect(r.summary.total).toBe(0);
  });

  it("ignora campos desconocidos", () => {
    const r = validateAnalysisResult(
      { opportunities: [validOpp({ secreto: "x", hack: true })], meta: "y" },
      "groq"
    );
    expect(r.opportunities[0]).not.toHaveProperty("secreto");
    expect(r).not.toHaveProperty("meta");
  });
});

describe("respuestas parciales e inválidas", () => {
  it("sin opportunities devuelve resumen vacío", () => {
    for (const data of [{}, { opportunities: [] }, { opportunities: "nada" }]) {
      const r = validateAnalysisResult(data, "groq");
      expect(r.opportunities).toEqual([]);
      expect(r.summary).toEqual({ high: 0, medium: 0, low: 0, total: 0 });
    }
  });

  it("filtra oportunidades sin contenido útil pero conserva las válidas", () => {
    const r = validateAnalysisResult(
      {
        opportunities: [{ reason: "abc", suggestedMessage: "xyz" }, validOpp()],
      },
      "groq"
    );
    expect(r.summary.total).toBe(1);
  });

  it("no-objeto lanza error limpio", () => {
    for (const data of ["hola", 42, null, undefined]) {
      expect(() => validateAnalysisResult(data, "groq")).toThrow();
    }
  });

  it("cuenta el resumen por prioridad", () => {
    const r = validateAnalysisResult(
      {
        opportunities: [
          validOpp({ priority: "high" }),
          validOpp({ priority: "medium" }),
          validOpp({ priority: "low" }),
        ],
      },
      "groq"
    );
    expect(r.summary).toEqual({ high: 1, medium: 1, low: 1, total: 3 });
  });
});

describe("extractJson", () => {
  it("JSON directo", () => {
    expect(extractJson('{"opportunities": []}')).toEqual({ opportunities: [] });
  });

  it("bloque markdown con fences", () => {
    expect(extractJson('```json\n{"opportunities": []}\n```')).toEqual({ opportunities: [] });
  });

  it("JSON envuelto en texto extra", () => {
    expect(extractJson('Aquí está: {"opportunities": []} fin.')).toEqual({ opportunities: [] });
  });

  it("basura sin JSON lanza error limpio", () => {
    expect(() => extractJson("PWNED sin llaves")).toThrow();
  });
});

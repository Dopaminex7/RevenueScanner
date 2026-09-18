// Tests del filtro de relevancia: preselección que abarata la IA sin decidir.
// No duplica casos del scrubber; verifica conteos, señales y representación.

import { describe, expect, it } from "vitest";
import { parseWhatsAppExport, toConversationString } from "./parser";
import type { ParsedMessage } from "./parser";
import { filterRelevant } from "./relevanceFilter";

function msg(participant: string, message: string, idx = 0): ParsedMessage {
  return { date: "12/08/2026", time: "10:35", participant, message, lineNumber: idx + 1, isSystem: false };
}

function commercial(n: number): ParsedMessage[] {
  return Array.from({ length: n }, (_, i) =>
    msg(i % 2 === 0 ? "Juan" : "Empresa", `Mensaje ${i} ¿cuánto cuesta? ¿tienen disponible?`)
  );
}

describe("conversaciones pequeñas pasan intactas", () => {
  it("conversación claramente relevante conserva todo y reporta señales", () => {
    const messages = [
      msg("Juan", "Hola, ¿cuánto cuesta el paquete?"),
      msg("Empresa", "Cuesta $4,500"),
      msg("Juan", "¿Tienen disponible? Me interesa mucho, quiero comprar"),
    ];
    const r = filterRelevant(messages, toConversationString);
    expect(r.wasFiltered).toBe(false);
    expect(r.keptMessages).toBe(3);
    expect(r.totalMessages).toBe(3);
    expect(r.relevantText).toBe(toConversationString(messages));
    expect(r.signalsFound).toEqual(
      expect.arrayContaining(["cuesta", "cuánto", "precio ($)", "disponib", "me interesa", "quiero", "comprar"])
    );
  });

  it("conversación irrelevante también pasa intacta (la IA decide, no el filtro)", () => {
    const messages = [msg("Ana", "Hola cómo estás"), msg("Luis", "Bien, nos vemos luego")];
    const r = filterRelevant(messages, toConversationString);
    expect(r.wasFiltered).toBe(false);
    expect(r.keptMessages).toBe(2);
    expect(r.relevantText).toBe(toConversationString(messages));
  });
});

describe("entradas límite", () => {
  it("vacío devuelve ceros sin lanzar", () => {
    const r = filterRelevant([], toConversationString);
    expect(r).toEqual({ relevantText: "", totalMessages: 0, keptMessages: 0, wasFiltered: false, signalsFound: [] });
  });

  it("sin señales reporta lista vacía pero conserva el texto", () => {
    const messages = [msg("Ana", "Hola"), msg("Luis", "Adiós")];
    const r = filterRelevant(messages, toConversationString);
    expect(r.signalsFound).toEqual([]);
    expect(r.keptMessages).toBe(2);
  });
});

describe("conversaciones grandes", () => {
  it("más de 150 mensajes activa el filtrado con tope y orden cronológico", () => {
    const messages = commercial(200);
    const r = filterRelevant(messages, toConversationString);
    expect(r.wasFiltered).toBe(true);
    expect(r.totalMessages).toBe(200);
    expect(r.keptMessages).toBeLessThanOrEqual(150);
    expect(r.keptMessages).toBeGreaterThan(0);
    // Orden cronológico: los índices de mensaje aparecen ascendentes.
    const nums = [...r.relevantText.matchAll(/Mensaje (\d+)/g)].map((m) => Number(m[1]));
    const sorted = [...nums].sort((a, b) => a - b);
    expect(nums).toEqual(sorted);
  });

  it("los últimos mensajes (desenlace) se conservan", () => {
    const messages = commercial(200);
    const r = filterRelevant(messages, toConversationString);
    expect(r.relevantText).toContain("Mensaje 199");
  });
});

describe("contrato hacia el pipeline", () => {
  it("la representación usa el mismo formato que espera el scrubber/IA", () => {
    const parsed = parseWhatsAppExport(
      "12/08/2026, 10:35 - Juan: Hola, ¿cuánto cuesta?\n12/08/2026, 10:36 - Empresa: Son $500"
    );
    const r = filterRelevant(parsed.messages, toConversationString);
    for (const line of r.relevantText.split("\n")) {
      expect(line).toMatch(/^\[.*\] .+: .+/);
    }
  });
});

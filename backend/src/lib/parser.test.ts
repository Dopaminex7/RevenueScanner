// Tests del parser de exportaciones de WhatsApp: formatos, participantes y contrato.
// No duplica casos del scrubber; verifica la forma que consumen relevance/scrubber.

import { describe, expect, it } from "vitest";
import {
  normalizeText,
  parseWhatsAppExport,
  toConversationString,
} from "./parser";
import { filterRelevant } from "./relevanceFilter";

describe("formatos de exportación", () => {
  it("Android válido: fecha, hora, participante y mensaje", () => {
    const r = parseWhatsAppExport("12/08/2026, 10:35 - Juan: Hola, ¿cuánto cuesta?");
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0]).toMatchObject({
      date: "12/08/2026",
      time: "10:35",
      participant: "Juan",
      message: "Hola, ¿cuánto cuesta?",
    });
    expect(r.participants).toEqual(["Juan"]);
  });

  it("iPhone válido con a.m./p. m.", () => {
    const r = parseWhatsAppExport(
      "12/08/2026, 10:35 p. m. - María: Hola\n12/08/2026, 10:40 a. m. - Empresa: Buenos días"
    );
    expect(r.messages).toHaveLength(2);
    expect(r.messages[0]?.participant).toBe("María");
    expect(r.messages[1]).toMatchObject({ time: "10:40 a. m.", participant: "Empresa" });
  });

  it("variante con corchetes", () => {
    const r = parseWhatsAppExport("[12/08/2026, 10:35:22] Juan: Hola");
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0]).toMatchObject({ participant: "Juan", message: "Hola" });
  });

  it("mensajes multilínea se agregan al mensaje abierto", () => {
    const r = parseWhatsAppExport(
      "12/08/2026, 10:35 - Juan: Hola, me interesa\nquisiera una cotización\npor favor"
    );
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0]?.message).toContain("cotización");
  });

  it("múltiples participantes en orden de aparición", () => {
    const r = parseWhatsAppExport(
      "12/08/2026, 10:35 - Juan: Hola\n12/08/2026, 10:36 - Empresa: Hola\n12/08/2026, 10:37 - Juan: Gracias"
    );
    expect(r.participants).toEqual(["Juan", "Empresa"]);
    expect(r.messages).toHaveLength(3);
  });

  it("varios mensajes del mismo participante conservan el orden", () => {
    const r = parseWhatsAppExport(
      "12/08/2026, 10:35 - Juan: Uno\n12/08/2026, 10:36 - Juan: Dos\n12/08/2026, 10:37 - Juan: Tres"
    );
    expect(r.messages.map((m) => m.message)).toEqual(["Uno", "Dos", "Tres"]);
  });

  it("nombres con caracteres especiales y teléfonos como participante", () => {
    const r = parseWhatsAppExport(
      "12/08/2026, 10:35 - María José: Hola\n12/08/2026, 10:36 - +52 55 1234 5678: Yo también"
    );
    expect(r.participants).toEqual(["María José", "+52 55 1234 5678"]);
  });
});

describe("entradas vacías e inválidas", () => {
  it("conversación vacía → cero mensajes sin lanzar", () => {
    for (const text of ["", "   ", "\n\n"]) {
      const r = parseWhatsAppExport(text);
      expect(r.messages).toEqual([]);
      expect(r.participants).toEqual([]);
    }
  });

  it("texto sin formato de exportación se agrupa como genérico", () => {
    const r = parseWhatsAppExport("hola como estas\nbien gracias");
    expect(r.messages.length).toBeGreaterThan(0);
    expect(r.participants).toEqual(["Participante"]);
  });
});

describe("normalización y representación", () => {
  it("normalizeText colapsa espacios sin destruir contenido", () => {
    expect(normalizeText("  hola   mundo  ")).toBe("hola mundo");
    expect(normalizeText("¿cuánto cuesta $4,500?")).toContain("$4,500");
  });

  it("toConversationString usa el formato [fecha hora] participante: mensaje", () => {
    const r = parseWhatsAppExport("12/08/2026, 10:35 - Juan: Hola");
    expect(toConversationString(r.messages)).toBe("[12/08/2026 10:35] Juan: Hola");
  });

  it("toConversationString recorta textos enormes marcando el corte", () => {
    const msgs = Array.from({ length: 500 }, (_, i) => ({
      date: "12/08/2026",
      time: "10:35",
      participant: "Juan",
      message: `mensaje número ${i} con suficiente texto para alargar la conversación`,
      lineNumber: i + 1,
      isSystem: false,
    }));
    const out = toConversationString(msgs);
    expect(out.length).toBeLessThanOrEqual(12000 + 100);
    expect(out).toContain("recortada");
  });
});

describe("contrato hacia relevance/scrubber (sin duplicar sus casos)", () => {
  it("la salida del parser alimenta filterRelevant directamente", () => {
    const r = parseWhatsAppExport(
      "12/08/2026, 10:35 - Juan: Hola, ¿cuánto cuesta?\n12/08/2026, 10:36 - Empresa: Son $500"
    );
    const filt = filterRelevant(r.messages, toConversationString);
    expect(filt.totalMessages).toBe(2);
    expect(typeof filt.relevantText).toBe("string");
    expect(Array.isArray(r.participants)).toBe(true);
    expect(r.participants.every((p) => typeof p === "string")).toBe(true);
  });
});

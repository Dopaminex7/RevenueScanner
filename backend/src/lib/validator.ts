import type { AnalysisResult } from "../ai/types";
import { ALLOWED_ACTIONS, ALLOWED_PRIORITIES, ALLOWED_TYPES } from "../ai/types";

function cleanString(value: unknown, max: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  // Sanitiza: quita HTML y caracteres de control, colapsa espacios.
  const noHtml = value.replace(/<[^>]*>/g, " ");
  const noControl = noHtml.replace(/[\u0000-\u001F\u007F]/g, " ");
  return noControl.replace(/\s+/g, " ").trim().slice(0, max);
}

/** Valida y normaliza la respuesta del modelo. Nunca confía ciegamente en ella. */
export function validateAnalysisResult(data: unknown, provider: string): AnalysisResult {
  if (typeof data !== "object" || data === null) {
    throw new Error("Respuesta de IA inválida: no es un objeto");
  }
  const obj = data as Record<string, unknown>;
  const rawOpps = Array.isArray(obj["opportunities"]) ? (obj["opportunities"] as unknown[]) : [];
  if (rawOpps.length === 0) {
    return {
      opportunities: [],
      summary: { high: 0, medium: 0, low: 0, total: 0 },
      analyzedAt: new Date().toISOString(),
      provider,
    };
  }

  const opportunities = rawOpps.slice(0, 10).map((raw, idx) => {
    const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
    const priority = ALLOWED_PRIORITIES.includes(o["priority"] as never)
      ? (o["priority"] as (typeof ALLOWED_PRIORITIES)[number])
      : "medium";
    const type = ALLOWED_TYPES.includes(o["type"] as never)
      ? (o["type"] as (typeof ALLOWED_TYPES)[number])
      : "other_opportunity";
    let intent = typeof o["intent"] === "number" ? o["intent"] : 0.5;
    if (!Number.isFinite(intent)) intent = 0.5;
    intent = Math.min(1, Math.max(0, intent));
    const recommendedAction = ALLOWED_ACTIONS.includes(o["recommendedAction"] as never)
      ? (o["recommendedAction"] as (typeof ALLOWED_ACTIONS)[number])
      : "follow_up";

    return {
      id: `opp-${idx + 1}`,
      clientLabel: cleanString(o["clientLabel"], 40, `Cliente ${idx + 1}`) || `Cliente ${idx + 1}`,
      priority,
      type,
      intent: Math.round(intent * 100) / 100,
      reason: cleanString(o["reason"], 500, "La conversación muestra señales de intención de compra."),
      lastInteraction: cleanString(o["lastInteraction"], 60, "No determinada"),
      recommendedAction,
      suggestedMessage: cleanString(o["suggestedMessage"], 800, ""),
    };
  });

  // Filtra oportunidades sin contenido útil.
  const useful = opportunities.filter((o) => o.reason.length >= 10 && o.suggestedMessage.length >= 10);

  const summary = {
    high: useful.filter((o) => o.priority === "high").length,
    medium: useful.filter((o) => o.priority === "medium").length,
    low: useful.filter((o) => o.priority === "low").length,
    total: useful.length,
  };

  return { opportunities: useful, summary, analyzedAt: new Date().toISOString(), provider };
}

/** Extrae JSON aunque el modelo lo envuelva en markdown o texto extra. */
export function extractJson(text: string): unknown {
  const trimmed = text.trim();
  // Caso 1: JSON directo
  try {
    return JSON.parse(trimmed);
  } catch {
    // sigue
  }
  // Caso 2: bloque ```json ... ```
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) {
    try {
      return JSON.parse(fence[1].trim());
    } catch {
      // sigue
    }
  }
  // Caso 3: primer { ... último }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) {
    const slice = trimmed.slice(start, end + 1);
    return JSON.parse(slice);
  }
  throw new Error("No se encontró JSON válido en la respuesta del modelo");
}

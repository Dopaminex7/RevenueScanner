// Proveedor heurístico local (sin llamadas externas).
// Abstracción explícita: se usa SOLO cuando no hay proveedores IA configurados
// (MVP funcional sin costo) o cuando ALLOW_LOCAL_FALLBACK=true. Su resultado se
// marca con provider:"local-heuristic" para no presentarlo como IA avanzada.
// Reglas: no inventa precios (solo usa $ explícitos), lenguaje probabilístico.

import type { AIProvider, AnalysisResult, Opportunity, OpportunityType } from "../types";

const PRICE_RE = /\$\s?[\d,]+(?:\.\d{1,2})?/;
const HIGH_SIGNALS = ["me interesa", "quiero", "compro", "comprar", "reservo", "reservar", "aparto", "transferencia", "pago"];
const QUOTE_SIGNALS = ["precio", "cuesta", "costo", "cotiz", "cuánto", "cuanto", "descuento", "oferta"];
const AVAIL_SIGNALS = ["disponib", "hay", "tienen", "queda", "stock", "entrega", "envío", "envio"];
const REACTIVATE_SIGNALS = ["gracias", "luego", "después", "despues", "lo pienso", "lo checo", "avísame", "avisame", "te aviso"];

function detectPrice(text: string): string | null {
  const m = text.match(PRICE_RE);
  return m ? m[0] : null;
}

function countAny(lower: string, list: string[]): number {
  return list.reduce((n, k) => (lower.includes(k) ? n + 1 : n), 0);
}

export class LocalHeuristicProvider implements AIProvider {
  readonly name = "local-heuristic";
  private enabled: boolean;

  constructor(enabled = (process.env["ALLOW_LOCAL_FALLBACK"] ?? "true") !== "false") {
    this.enabled = enabled;
  }

  isConfigured(): boolean {
    return this.enabled;
  }

  async analyzeConversation(conversation: string): Promise<AnalysisResult> {
    const lower = conversation.toLowerCase();
    const lines = conversation.split("\n").filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return { opportunities: [], summary: { high: 0, medium: 0, low: 0, total: 0 }, analyzedAt: new Date().toISOString(), provider: this.name };
    }

    const price = detectPrice(conversation);
    const highCount = countAny(lower, HIGH_SIGNALS);
    const quoteCount = countAny(lower, QUOTE_SIGNALS);
    const availCount = countAny(lower, AVAIL_SIGNALS);
    const reactCount = countAny(lower, REACTIVATE_SIGNALS);
    const hasQuestion = conversation.includes("?");
    const lastLine = lines[lines.length - 1] ?? "";

    const opportunities: Opportunity[] = [];
    let n = 0;
    const push = (o: Omit<Opportunity, "id" | "clientLabel">) => {
      n += 1;
      opportunities.push({ ...o, id: `opp-${n}`, clientLabel: `Cliente ${n}` });
    };

    // Caso 1: cotización abandonada (precio + disponibilidad + sin cierre claro).
    if ((quoteCount > 0 || price) && availCount > 0 && highCount > 0) {
      const priceTxt = price ? ` El cliente recibió una cotización de ${price}.` : "";
      push({
        priority: "high",
        type: "abandoned_quote",
        intent: 0.82,
        reason: `La conversación muestra señales de intención de compra: preguntó precio y disponibilidad y manifestó interés.${priceTxt} No se observa cierre ni seguimiento.`,
        lastInteraction: "Reciente (según el chat)",
        recommendedAction: "follow_up",
        suggestedMessage:
          "Hola, ¿cómo estás? Vi que te interesaba el producto y querías confirmar disponibilidad. ¿Te ayudo a coordinarlo?",
      });
    } else if (highCount >= 2 || (highCount >= 1 && quoteCount >= 1)) {
      // Caso 2: alta intención.
      push({
        priority: "high",
        type: "high_intent" as OpportunityType,
        intent: 0.78,
        reason:
          "La conversación muestra señales de intención de compra: el cliente expresó interés explícito y pidió información para decidir.",
        lastInteraction: "Reciente (según el chat)",
        recommendedAction: "follow_up",
        suggestedMessage:
          "Hola, ¿cómo estás? Quería saber si todavía te interesa. Si quieres, puedo ayudarte a coordinarlo.",
      });
    } else if (quoteCount > 0 || price) {
      // Caso 3: cotización sin seguimiento.
      const priceTxt = price ? ` El cliente recibió una cotización de ${price}.` : "";
      push({
        priority: "medium",
        type: "follow_up",
        intent: 0.6,
        reason: `Posible seguimiento: pidieron precio o cotización y la conversación requiere atención.${priceTxt}`,
        lastInteraction: "Reciente (según el chat)",
        recommendedAction: "follow_up",
        suggestedMessage:
          "Hola, te comparto seguimiento a la cotización que pediste. ¿Te gustaría que te confirme disponibilidad y tiempos de entrega?",
      });
    }

    // Caso 4: reactivación (cliente que se enfrió).
    if (reactCount > 0 && opportunities.length < 3) {
      push({
        priority: "low",
        type: "reactivation",
        intent: 0.42,
        reason:
          "Cliente reactivable: la conversación se pausó con respuestas vagas o promesa de retomar después. Podría necesitar un mensaje amable.",
        lastInteraction: "No determinada",
        recommendedAction: "reactivate",
        suggestedMessage:
          "Hola, ¿cómo has estado? Solo pasaba a saludarte y ver si aún te interesa lo que platicamos. Quedo atento.",
      });
    } else if (hasQuestion && opportunities.length === 0 && lines.length >= 4) {
      // Caso 5: pregunta sin respuesta clara → requiere atención.
      push({
        priority: "low",
        type: "other_opportunity",
        intent: 0.35,
        reason:
          "Conversación que requiere atención: hay preguntas del cliente sin un cierre claro en el texto analizado.",
        lastInteraction: lastLine.slice(0, 60) || "No determinada",
        recommendedAction: "follow_up",
        suggestedMessage:
          "Hola, ¿cómo estás? Quería dar seguimiento a tu mensaje anterior. ¿Te ayudo con alguna duda?",
      });
    }

    const summary = {
      high: opportunities.filter((o) => o.priority === "high").length,
      medium: opportunities.filter((o) => o.priority === "medium").length,
      low: opportunities.filter((o) => o.priority === "low").length,
      total: opportunities.length,
    };
    return { opportunities, summary, analyzedAt: new Date().toISOString(), provider: this.name };
  }
}

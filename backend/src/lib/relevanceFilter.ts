// Filtro inicial de relevancia para reducir costos de IA.
// SOLO preselección: la decisión final siempre la toma la IA.
// Nunca descarta una conversación por completo por falta de keywords.

import type { ParsedMessage } from "./parser";

export const RELEVANCE_KEYWORDS = [
  "precio",
  "precios",
  "costo",
  "cuesta",
  "cuestan",
  "cotizaci",
  "cotiza",
  "disponib",
  "me interesa",
  "me interesan",
  "quiero",
  "quiere",
  "comprar",
  "compro",
  "compra",
  "reservar",
  "reserva",
  "aparto",
  "apartado",
  "cuando",
  "cuándo",
  "mañana",
  "manana",
  "transferencia",
  "transfiero",
  "pago",
  "pagar",
  "pagu",
  "envio",
  "envío",
  "envian",
  "descuento",
  "desc",
  "oferta",
  "promoci",
  "entrega",
  "factura",
  "pedido",
  "orden",
  "informe",
  "informes",
  "cuanto",
  "cuánto",
  "horario",
  "sucursal",
  "tienda",
  "agenda",
  "cita",
  "contratar",
];

const PRICE_RE = /\$\s?\d[\d,.]*/;
const QUESTION_RE = /\?/;

export interface RelevanceResult {
  relevantText: string;
  totalMessages: number;
  keptMessages: number;
  wasFiltered: boolean;
  signalsFound: string[];
}

function scoreMessage(msg: string): { score: number; signals: string[] } {
  const lower = msg.toLowerCase();
  let score = 0;
  const signals: string[] = [];
  for (const kw of RELEVANCE_KEYWORDS) {
    if (lower.includes(kw)) {
      score += 1;
      if (signals.length < 12 && !signals.includes(kw)) signals.push(kw);
    }
  }
  if (PRICE_RE.test(msg)) {
    score += 3;
    if (!signals.includes("precio ($)")) signals.push("precio ($)");
  }
  if (QUESTION_RE.test(msg)) score += 0.5;
  if (msg.length > 400) score -= 0.5; // mensajes larguísimos suelen ser ruido
  return { score, signals };
}

const MAX_MESSAGES_FOR_AI = 150;
const MAX_CHARS_FOR_AI = 12000;

export function filterRelevant(
  messages: ParsedMessage[],
  toString: (msgs: ParsedMessage[], maxChars?: number) => string
): RelevanceResult {
  const totalMessages = messages.length;
  if (totalMessages === 0) {
    return { relevantText: "", totalMessages: 0, keptMessages: 0, wasFiltered: false, signalsFound: [] };
  }

  const scored = messages.map((m, idx) => {
    const { score, signals } = scoreMessage(m.message);
    // Recencia: los últimos mensajes pesan un poco más (posible seguimiento pendiente).
    const recencyBoost = idx >= totalMessages - 20 ? 0.75 : 0;
    return { m, idx, score: score + recencyBoost, signals };
  });

  const allSignals = Array.from(new Set(scored.flatMap((s) => s.signals)));

  // Si la conversación ya es pequeña, no filtrar.
  const fullText = toString(messages, MAX_CHARS_FOR_AI);
  if (totalMessages <= MAX_MESSAGES_FOR_AI && fullText.length <= MAX_CHARS_FOR_AI) {
    return {
      relevantText: fullText,
      totalMessages,
      keptMessages: totalMessages,
      wasFiltered: false,
      signalsFound: allSignals,
    };
  }

  // Conversación grande: conserva top por señal + últimos 40 mensajes (desenlace).
  const byScore = [...scored].sort((a, b) => b.score - a.score);
  const keepIdx = new Set<number>();
  for (const s of byScore.slice(0, MAX_MESSAGES_FOR_AI - 40)) keepIdx.add(s.idx);
  for (let i = Math.max(0, totalMessages - 40); i < totalMessages; i++) keepIdx.add(i);

  const kept = messages.filter((_, i) => keepIdx.has(i));
  // Reordena cronológicamente.
  const orderedIdx = Array.from(keepIdx).sort((a, b) => a - b);
  const ordered = orderedIdx.map((i) => messages[i]);

  return {
    relevantText: toString(ordered, MAX_CHARS_FOR_AI),
    totalMessages,
    keptMessages: kept.length,
    wasFiltered: true,
    signalsFound: allSignals,
  };
}

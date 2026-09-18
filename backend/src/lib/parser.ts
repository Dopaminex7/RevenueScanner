// Parser de exportaciones .txt de WhatsApp.
// Soporta variantes comunes en español (Android / iPhone) y mensajes multilínea.

export interface ParsedMessage {
  date: string;
  time: string;
  participant: string;
  message: string;
  lineNumber: number;
  isSystem: boolean;
}

export interface ParseResult {
  messages: ParsedMessage[];
  participants: string[];
  systemMessagesSkipped: number;
}

const PATTERNS: RegExp[] = [
  // 12/08/2026, 10:35 - Juan: Hola   |  12/08/2026, 10:35 p. m. - Juan: Hola
  /^(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:[ap]\s*\.?\s*m\s*\.?)?)\s*[-–—]\s*([^:]+?):\s*(.*)$/i,
  // [12/08/2026, 10:35:22] Juan: Hola
  /^\[(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AP]M)?)\]\s*([^:]+?):\s*(.*)$/,
  // 08/12/2026, 10:35 AM - Juan: Hola
  /^(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?\s*[AP]M)\s*[-–—]\s*([^:]+?):\s*(.*)$/i,
  // 2026-08-12, 10:35 - Juan: Hola (algunas exportaciones)
  /^(\d{4}-\d{1,2}-\d{1,2}),?\s+(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—]\s*([^:]+?):\s*(.*)$/,
];

const SYSTEM_PATTERNS: RegExp[] = [
  /^(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4}|\d{4}-\d{1,2}-\d{1,2}|\[.*\]),?\s+\d{1,2}:\d{2}.*[-–—\]]\s*(.*)$/,
];

function tryMatch(line: string): ParsedMessage | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  for (const re of PATTERNS) {
    const m = trimmed.match(re);
    if (m) {
      const participant = (m[3] ?? "").trim();
      // Nombre de sistema típico sin ":" real ya fue capturado; si el participante
      // parece mensaje de sistema, lo marcamos aparte.
      if (!participant || participant.length > 60) continue;
      return {
        date: m[1].trim(),
        time: m[2].trim(),
        participant,
        message: (m[4] ?? "").trim(),
        lineNumber: 0,
        isSystem: false,
      };
    }
  }
  return null;
}

function isSystemLine(line: string): { date: string; time: string; message: string } | null {
  const trimmed = line.trim();
  for (const re of SYSTEM_PATTERNS) {
    const m = trimmed.match(re);
    if (m) {
      return { date: "", time: "", message: (m[2] ?? trimmed).trim() };
    }
  }
  return null;
}

/** Normaliza espacios sin destruir contenido comercial (precios, preguntas). */
export function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .trim();
}

export function parseWhatsAppExport(rawText: string): ParseResult {
  const text = normalizeText(rawText);
  const lines = text.split("\n");
  const messages: ParsedMessage[] = [];
  let systemMessagesSkipped = 0;
  let current: ParsedMessage | null = null;

  lines.forEach((line, idx) => {
    if (!line.trim()) return;
    const matched = tryMatch(line);
    if (matched) {
      matched.lineNumber = idx + 1;
      messages.push(matched);
      current = matched;
      return;
    }
    const sys = isSystemLine(line);
    if (sys && !line.includes(":")) {
      // Línea de sistema (ej. "Los mensajes están cifrados...") se ignora del análisis.
      systemMessagesSkipped += 1;
      current = null;
      return;
    }
    // Si no coincide con un nuevo mensaje pero hay uno abierto, es multilínea.
    if (current) {
      current.message += "\n" + line.trim();
    } else {
      // Texto pegado sin formato de exportación: se agrupa como mensaje genérico.
      const generic: ParsedMessage = {
        date: "",
        time: "",
        participant: "Participante",
        message: line.trim(),
        lineNumber: idx + 1,
        isSystem: false,
      };
      messages.push(generic);
      current = generic;
    }
  });

  // Filtrar mensajes vacíos tipo "<Multimedia omitido>" se conservan pero marcados;
  // no se eliminan porque dan contexto de que hubo interacción.
  const participants: string[] = [];
  for (const m of messages) {
    if (!participants.includes(m.participant)) participants.push(m.participant);
  }

  return { messages, participants, systemMessagesSkipped };
}

/** Convierte mensajes parseados al formato compacto que se envía a la IA. */
export function toConversationString(messages: ParsedMessage[], maxChars = 12000): string {
  const lines = messages.map((m) => {
    const who = m.participant || "Participante";
    const when = m.date && m.time ? `${m.date} ${m.time}` : "sin fecha";
    return `[${when}] ${who}: ${m.message}`;
  });
  let out = lines.join("\n");
  if (out.length > maxChars) {
    // Conserva el inicio (contexto) y el final (desenlace) cuando hay que recortar.
    const head = out.slice(0, Math.floor(maxChars * 0.4));
    const tail = out.slice(out.length - Math.floor(maxChars * 0.6));
    out = `${head}\n[...conversación recortada por longitud...]\n${tail}`;
  }
  return out;
}

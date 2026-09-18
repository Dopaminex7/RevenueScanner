// PII Scrubber: capa adicional de privacidad antes de llamar a la IA.
// NO es anonimización perfecta. Reduce exposición de datos personales
// conservando el contexto comercial necesario para el análisis.

export interface ScrubResult {
  scrubbedText: string;
  participantMap: Record<string, string>;
  replacements: number;
}

const EMAIL_RE = /[\p{L}\p{N}._%+-]+@[A-Za-z0-9.-]+\.[a-zA-Z]{2,}/gu;
// Email sin TLD (p. ej. usuario@test). Corre DESPUÉS de EMAIL_RE: los correos
// con TLD ya fueron consumidos. Exige @ con parte local y dominio para no
// capturar texto normal; las menciones tipo "@todos" no matchean (sin local).
// Fronteras Unicode explícitas en vez de \b: \b es ASCII y fallaría ante una
// letra no ASCII (p. ej. el espacio previo a "ñoñ@test" no forma frontera \b).
// Para texto ASCII el comportamiento es idéntico al anterior.
const EMAIL_NO_TLD_RE = /(?<![\p{L}\p{N}_])[\p{L}\p{N}._%+-]{2,}@[A-Za-z0-9-]{2,}(?![\p{L}\p{N}_])/gu;
const URL_RE = /https?:\/\/[^\s)]+/g;
// RFC mexicano (3-4 letras mayúsculas + fecha YYMMDD válida + 3 homoclave).
// Solo mayúsculas a propósito: reduce falsos positivos con palabras normales.
const RFC_RE = /\b[A-ZÑ&]{3,4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[A-Z0-9]{3}\b/g;
// CURP mexicana (18 caracteres, estructura estricta con sexo y entidad).
const CURP_RE =
  /\b[A-Z]{4}\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[HM][A-Z]{2}[B-DF-HJ-NP-TV-Z]{3}[A-Z0-9]{2}\b/g;
// IPv4 con octetos 0-255 estrictos. Corre ANTES de PHONE_RE: PHONE_RE acepta
// "." como separador y devoraría los octetos de una IP si corriera primero.
const IPV4_RE = /\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g;
// Teléfonos MX/LATAM: +52 33 1234 5678, 55-1234-5678, (33) 12345678, etc.
// Fronteras (?<!\d) / (?!\d): impiden consumir parcialmente secuencias de
// 16+ dígitos (CLABE, cuentas largas), que deben llegar completas a
// LONG_DIGITS_RE. No altera teléfonos acotados, precios, fechas ni pedidos.
const PHONE_RE = /(?<!\d)(\+?\d{1,3}[\s\-.]?)?(\(?\d{2,4}\)?[\s\-.]?\d{3,4}[\s\-.]?\d{3,4})(?!\d)/g;
// Tarjetas: 4 bloques de 4 dígitos
const CARD_RE = /\b\d{4}[\s\-]?\d{4}[\s\-]?\d{4}[\s\-]?\d{4}\b/g;
// Clabe / cuentas largas
const LONG_DIGITS_RE = /\b\d{10,}\b/g;
// Direcciones físicas en dos niveles (heurística ES-MX, mismo token [ADDRESS]).
// Nivel A (palabras inequívocas): laxo a propósito, sin exigir número, para
// no perder casos como "Vivo en Colonia Centro".
const ADDRESS_STRONG_RE =
  /((calle|avenida|bulevar|colonia|fraccionamiento|código postal|codigo postal|manzana|edificio|departamento|interior|exterior)[^,\n]{0,80})/gi;
// Nivel B (abreviaturas ambiguas): exige frontera de palabra Unicode y un
// corroborador numérico en la ventana de 80 caracteres, para no destruir
// texto comercial ("avísame", "interesa"...). \b ASCII no basta: entre la
// "v" y la "í" de "avísame" sí hay frontera \b; por eso se usa \p{L}\p{N}.
const ADDRESS_WEAK_RE =
  /((?<![\p{L}\p{N}_])(av|blvd|col|fracc|num|lt|mz|ext|int|depto|piso|lote|c\.p\.|cp)(?![\p{L}\p{N}_])\.?[^,\n]{0,80})/giu;
// Corroboradores: #/No./N°/número + dígitos, CP de 5 dígitos, o número de
// 1-5 dígitos en la ventana (p. ej. "Av. Juárez 456").
const ADDRESS_CORROBORATOR_RE = /(#|No\.?|N°|n[úu]mero)\s*\d+|\b\d{5}\b|\b\d{1,5}\b/;

function scrubPhonesAndEmails(text: string): { text: string; count: number } {
  let count = 0;
  let out = text.replace(EMAIL_RE, () => {
    count += 1;
    return "[EMAIL]";
  });
  out = out.replace(EMAIL_NO_TLD_RE, () => {
    count += 1;
    return "[EMAIL]";
  });
  out = out.replace(URL_RE, () => {
    count += 1;
    return "[LINK]";
  });
  out = out.replace(RFC_RE, () => {
    count += 1;
    return "[TAX_ID]";
  });
  out = out.replace(CURP_RE, () => {
    count += 1;
    return "[TAX_ID]";
  });
  out = out.replace(CARD_RE, () => {
    count += 1;
    return "[CARD]";
  });
  out = out.replace(IPV4_RE, () => {
    count += 1;
    return "[IP]";
  });
  // Evita reemplazar años/fechas: solo reemplaza candidatos con al menos 9 dígitos
  // totales o con prefijo + / paréntesis.
  out = out.replace(PHONE_RE, (match) => {
    const digits = match.replace(/\D/g, "");
    if (digits.length < 9 || digits.length > 15) return match;
    // Evita fechas tipo 12/08/2026 (ya separadas por /) — el regex no las captura,
    // pero por seguridad ignoramos secuencias que parecen año.
    if (/^\d{4}$/.test(match.trim())) return match;
    count += 1;
    return "[PHONE]";
  });
  out = out.replace(LONG_DIGITS_RE, (match) => {
    // No reemplazar años sueltos de 4 dígitos (ya excluidos por {10,}).
    count += 1;
    return "[ACCOUNT]";
  });
  return { text: out, count };
}

export function scrubPii(conversationText: string, participants: string[]): ScrubResult {
  let out = conversationText;
  let replacements = 0;

  // 1. Mapa de participantes → Cliente N (orden de aparición).
  const participantMap: Record<string, string> = {};
  participants.forEach((name, idx) => {
    const clean = name.trim();
    if (!clean || clean === "Participante") return;
    const lower = clean.toLowerCase();
    if (lower.includes("multimedia") || lower.includes("cifrado")) return;
    participantMap[clean] = `Cliente ${idx + 1}`;
  });

  // Aliases de pila: tokens de nombres multipartita → mismo Cliente N.
  // Reglas estrictas: con letra, mínimo 4 caracteres e inequívoco entre
  // participantes ("Juan Pérez"+"Juan López" → sin alias "Juan"). Sin NER,
  // sin listas, sin terceros. El reemplazo (más-largo-primero, sensible a
  // mayúsculas) no cambia: el nombre completo gana al alias y "Juanito"
  // no matchea el alias "Juan" (el reemplazo es literal).
  const MIN_ALIAS_LENGTH = 4;
  const aliasKeys = new Set<string>();
  participants.forEach((name, idx) => {
    const clean = name.trim();
    if (!clean) return;
    const tokens = clean.match(/[\p{L}\p{N}]+/gu) ?? [];
    if (tokens.length < 2) return;
    for (const token of tokens) {
      if (!/[\p{L}]/u.test(token) || [...token].length < MIN_ALIAS_LENGTH) continue;
      const lower = token.toLowerCase();
      const ambiguous = participants.some(
        (other, j) => j !== idx && other.toLowerCase().includes(lower)
      );
      if (ambiguous) continue;
      if (!(token in participantMap)) {
        participantMap[token] = `Cliente ${idx + 1}`;
        aliasKeys.add(token);
      }
    }
  });

  // Reemplaza nombres (más largos primero para evitar subcadenas).
  // Solo los aliases llevan fronteras Unicode: así "Juanito" no matchea el
  // alias "Juan", mientras los nombres completos conservan su mecanismo.
  const names = Object.keys(participantMap).sort((a, b) => b.length - a.length);
  for (const name of names) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const isAlias = aliasKeys.has(name);
    const pattern = isAlias ? `(?<![\\p{L}\\p{N}_])${escaped}(?![\\p{L}\\p{N}_])` : escaped;
    const re = new RegExp(pattern, isAlias ? "gu" : "g");
    const matches = out.match(re);
    if (matches) replacements += matches.length;
    out = out.replace(re, participantMap[name]);
  }

  // 2. Direcciones físicas en dos niveles (misma posición, mismo token).
  out = out.replace(ADDRESS_STRONG_RE, () => {
    replacements += 1;
    return "[ADDRESS]";
  });
  out = out.replace(
    ADDRESS_WEAK_RE,
    (match: string, _whole: string, _fragment: string, offset: number, full: string) => {
      // El corroborador se busca en 80 caracteres desde el fragmento (puede
      // cruzar comas: "Col. Roma, C.P. 44100" se protege completo).
      const window = full.slice(offset, offset + 80);
      if (!ADDRESS_CORROBORATOR_RE.test(window)) return match;
      replacements += 1;
      return "[ADDRESS]";
    }
  );

  // 3. Teléfonos, emails, links, tarjetas, cuentas.
  const r = scrubPhonesAndEmails(out);
  out = r.text;
  replacements += r.count;

  return { scrubbedText: out, participantMap, replacements };
}

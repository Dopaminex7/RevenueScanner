export function formatIntent(intent: number): string {
  const pct = Math.round(intent * 100);
  return `${pct}%`;
}

export function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
  } catch {
    return iso;
  }
}

export function providerLabel(provider: string): string {
  if (provider === "groq") return "Análisis con IA (Groq)";
  if (provider === "openrouter") return "Análisis con IA (respaldo)";
  if (provider === "local-heuristic") return "Análisis preliminar local";
  return "Análisis completado";
}

import type { NextFunction, Request, Response } from "express";

/** Validación de entrada para /api/analyze. No confía solo en el frontend. */
export const MAX_INPUT_CHARS = 200_000;
export const MIN_INPUT_CHARS = 20;

export function validateAnalyzeInput(body: unknown): { text: string } {
  if (typeof body !== "object" || body === null) {
    throw inputError("Solicitud inválida.");
  }
  const text = (body as Record<string, unknown>)["text"];
  if (typeof text !== "string") {
    throw inputError("La conversación parece estar vacía. Agrega más mensajes e inténtalo nuevamente.");
  }
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length < MIN_INPUT_CHARS) {
    throw inputError("La conversación parece estar vacía. Agrega más mensajes e inténtalo nuevamente.");
  }
  if (trimmed.length > MAX_INPUT_CHARS) {
    throw inputError(
      `La conversación es muy grande (${Math.round(trimmed.length / 1024)} KB). Pega hasta ${Math.round(
        MAX_INPUT_CHARS / 1024
      )} KB o divide el archivo e inténtalo de nuevo.`
    );
  }
  // Sanitización básica: elimina NULs; el resto se conserva para el análisis.
  const sanitized = trimmed.replace(/\u0000/g, "");
  return { text: sanitized };
}

export class InputError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

function inputError(message: string): InputError {
  return new InputError(message);
}

/** Manejo seguro de errores: mensajes accionables, sin stack traces ni secrets. */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof InputError) {
    res.status(400).json({ error: err.message });
    return;
  }
  if (err instanceof SyntaxError && /JSON/i.test((err as Error).message)) {
    res.status(400).json({ error: "Solicitud inválida. Revisa el formato e inténtalo de nuevo." });
    return;
  }
  // Rate limit de express-rate-limit llega con status 429.
  const status =
    typeof err === "object" && err !== null && "status" in err && typeof (err as Record<string, unknown>)["status"] === "number"
      ? ((err as Record<string, unknown>)["status"] as number)
      : 500;
  if (status === 429) {
    res.status(429).json({ error: "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo." });
    return;
  }
  // Fallos de proveedores IA → 503 con mensaje amigable (sin detalles internos).
  res.status(503).json({
    error: "No pudimos analizar esta conversación en este momento. Inténtalo nuevamente en unos minutos.",
  });
}

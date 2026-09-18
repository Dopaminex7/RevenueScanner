// Capa de servicios: lógica de negocio del frontend.
// Los componentes/hooks hablan con servicios; los servicios hablan con lib/api.
// Nunca se llaman proveedores de IA directamente desde aquí.

import { analyzeConversation as apiAnalyze, createCheckout, fetchConfig } from "../lib/api";
import type { AnalyzeResponse } from "../types";
import { validateText } from "../utils/validation";

export async function runAnalysis(text: string, signal?: AbortSignal): Promise<AnalyzeResponse> {
  const err = validateText(text);
  if (err) throw new Error(err);
  return apiAnalyze(text, signal);
}

export { fetchConfig, createCheckout };

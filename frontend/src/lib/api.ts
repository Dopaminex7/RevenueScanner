import type { AnalyzeResponse, BackendConfig } from "../types";

const API_BASE = import.meta.env.VITE_API_URL ?? "";

const CONNECTION_ERROR = "No pudimos conectar con Revenue Scanner. Revisa tu conexión e inténtalo nuevamente.";

async function parseError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string };
    if (data?.error) return data.error;
  } catch {
    // ignora
  }
  if (res.status === 429) return "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.";
  if (res.status >= 500) return "No pudimos analizar esta conversación en este momento. Inténtalo nuevamente en unos minutos.";
  return "Ocurrió un error. Inténtalo de nuevo.";
}

export async function analyzeConversation(text: string, signal?: AbortSignal): Promise<AnalyzeResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal,
    });
  } catch {
    throw new Error(CONNECTION_ERROR);
  }
  if (!res.ok) throw new Error(await parseError(res));
  return (await res.json()) as AnalyzeResponse;
}

export async function fetchConfig(): Promise<BackendConfig | null> {
  try {
    const res = await fetch(`${API_BASE}/api/config`);
    if (!res.ok) return null;
    return (await res.json()) as BackendConfig;
  } catch {
    return null;
  }
}

export async function createCheckout(planId: string): Promise<{ message: string; priceMXN: number }> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api/payments/create-checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId }),
    });
  } catch {
    throw new Error(CONNECTION_ERROR);
  }
  const data = (await res.json()) as { message?: string; priceMXN?: number; error?: string };
  if (!res.ok) throw new Error(data.error ?? "No se pudo iniciar el pago.");
  return { message: data.message ?? "", priceMXN: data.priceMXN ?? 99 };
}

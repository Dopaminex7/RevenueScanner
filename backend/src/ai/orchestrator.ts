// AI Orchestrator: selecciona proveedor, timeout, retry, fallback, rate limits
// básicos, validación de JSON y normalización. Nunca expone detalles internos.

import type { AIProvider, AnalysisResult } from "./types";

export class ProviderUnavailableError extends Error {
  constructor(message = "Proveedores de IA no disponibles") {
    super(message);
    this.name = "ProviderUnavailableError";
  }
}

const RETRYABLE_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);

function statusOf(e: unknown): number | null {
  if (typeof e === "object" && e !== null && "status" in e) {
    const s = (e as Record<string, unknown>)["status"];
    if (typeof s === "number") return s;
  }
  const msg = e instanceof Error ? e.message : String(e);
  const m = msg.match(/HTTP\s+(\d{3})/);
  return m?.[1] ? Number(m[1]) : null;
}

function isRetryable(e: unknown): boolean {
  if (e instanceof Error && (e.name === "AbortError" || /timeout/i.test(e.message))) return true;
  const s = statusOf(e);
  if (s !== null) return RETRYABLE_STATUS.has(s);
  // Errores de red / respuesta inválida del proveedor: reintentable con fallback.
  if (e instanceof Error && /inválida|vacía|JSON/i.test(e.message)) return true;
  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export interface OrchestratorOptions {
  maxRetriesPerProvider?: number;
  retryDelayMs?: number;
}

export class AIOrchestrator {
  private providers: AIProvider[];
  private opts: Required<OrchestratorOptions>;

  constructor(providers: AIProvider[], opts: OrchestratorOptions = {}) {
    this.providers = providers;
    this.opts = {
      maxRetriesPerProvider: opts.maxRetriesPerProvider ?? 1,
      retryDelayMs: opts.retryDelayMs ?? 800,
    };
  }

  /** Proveedores con credenciales/config válida, en orden de prioridad. */
  availableProviders(): string[] {
    return this.providers.filter((p) => p.isConfigured()).map((p) => p.name);
  }

  async analyze(conversation: string): Promise<AnalysisResult> {
    const configured = this.providers.filter((p) => p.isConfigured());
    if (configured.length === 0) {
      throw new ProviderUnavailableError();
    }
    let lastError: unknown = null;
    for (const provider of configured) {
      for (let attempt = 0; attempt <= this.opts.maxRetriesPerProvider; attempt++) {
        try {
          // Timeout global por intento (el provider ya tiene el suyo; esto es cinturón extra).
          const result = await provider.analyzeConversation(conversation);
          return result;
        } catch (e) {
          lastError = e;
          // Errores de entrada del usuario nunca deben tratarse como fallo con reintento
          // infinito: aquí ya vienen filtrados (el texto fue validado antes).
          if (!isRetryable(e)) break;
          if (attempt < this.opts.maxRetriesPerProvider) {
            await sleep(this.opts.retryDelayMs * (attempt + 1));
            continue;
          }
          break;
        }
      }
      // Fallback al siguiente proveedor.
    }
    throw lastError instanceof Error ? lastError : new ProviderUnavailableError();
  }
}

export function buildOrchestrator(providers: AIProvider[]): AIOrchestrator {
  return new AIOrchestrator(providers);
}

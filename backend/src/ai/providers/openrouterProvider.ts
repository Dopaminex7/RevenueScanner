// Proveedor de respaldo: OpenRouter con política restringida.
// PROHIBIDO usar "openrouter/free" o dejar que OpenRouter elija cualquier proveedor libre.
// Solo se permiten modelos/proveedores aprobados que cumplan:
//  1. No usar los datos para entrenamiento (data_collection: deny).
//  2. Controles de retención/ZDR cuando estén disponibles.
//  3. Uso comercial permitido. 4. API de inferencia adecuada. 5. Política revisada.
//
// Modelos aprobados (revisar periódicamente antes de producción):
//  - meta-llama/llama-3.3-70b-instruct
//  - openai/gpt-4o-mini
//  - anthropic/claude-3-5-sonnet
// Si OPENROUTER_MODEL pide otro modelo fuera de la lista, se bloquea.

import { buildUserPrompt, SYSTEM_PROMPT } from "../prompt";
import type { AIProvider, AnalysisResult } from "../types";
import { extractJson, validateAnalysisResult } from "../../lib/validator";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 30000;

export const APPROVED_OPENROUTER_MODELS = [
  "meta-llama/llama-3.3-70b-instruct",
  "openai/gpt-4o-mini",
  "anthropic/claude-3-5-sonnet",
] as const;

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

export class OpenRouterProvider implements AIProvider {
  readonly name = "openrouter";
  private apiKey: string;
  private model: string;

  constructor(
    apiKey = process.env["OPENROUTER_API_KEY"] ?? "",
    model = process.env["OPENROUTER_MODEL"] ?? "meta-llama/llama-3.3-70b-instruct"
  ) {
    this.apiKey = apiKey;
    this.model = model;
  }

  isConfigured(): boolean {
    if (this.apiKey.length <= 10) return false;
    return (APPROVED_OPENROUTER_MODELS as readonly string[]).includes(this.model);
  }

  /** Razón por la que el proveedor está bloqueado (para logs internos, no al usuario). */
  blockReason(): string | null {
    if (this.apiKey.length <= 10) return "sin API key";
    if (!(APPROVED_OPENROUTER_MODELS as readonly string[]).includes(this.model)) {
      return `modelo no aprobado: ${this.model}`;
    }
    return null;
  }

  async analyzeConversation(conversation: string): Promise<AnalysisResult> {
    if (!this.isConfigured()) throw new Error(`OpenRouter bloqueado: ${this.blockReason()}`);
    const body = {
      model: this.model,
      temperature: 0.2,
      max_tokens: 2000,
      response_format: { type: "json_object" },
      // Exige proveedores que no entrenen con los datos.
      provider: { allow_fallbacks: false, data_collection: "deny" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(conversation) },
      ],
    };
    let res: Response;
    try {
      res = await fetchWithTimeout(
        OPENROUTER_URL,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
            "HTTP-Referer": process.env["OPENROUTER_SITE_URL"] ?? "http://localhost:5173",
            "X-Title": process.env["OPENROUTER_APP_NAME"] ?? "Revenue Scanner",
          },
          body: JSON.stringify(body),
        },
        TIMEOUT_MS
      );
    } catch (e) {
      const err = e as Error;
      if (err.name === "AbortError") {
        const t = new Error("OpenRouter timeout");
        (t as unknown as Record<string, unknown>)["status"] = 504;
        throw t;
      }
      throw e;
    }
    if (!res.ok) {
      const err = new Error(`OpenRouter HTTP ${res.status}`);
      (err as unknown as Record<string, unknown>)["status"] = res.status;
      throw err;
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content ?? "";
    if (!content) throw new Error("OpenRouter devolvió respuesta vacía");
    const parsed = extractJson(content);
    return validateAnalysisResult(parsed, this.name);
  }
}

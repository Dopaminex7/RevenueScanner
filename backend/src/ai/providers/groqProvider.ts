// Proveedor principal: Groq.
// Las API keys viven solo en variables de entorno del backend.
// Se usan los controles de privacidad disponibles de Groq (plan API: los datos
// enviados a la API no se usan para entrenamiento según su política vigente;
// revisa https://groq.com/privacy-policy antes de producción).

import { buildUserPrompt, SYSTEM_PROMPT } from "../prompt";
import type { AIProvider, AnalysisResult } from "../types";
import { extractJson, validateAnalysisResult } from "../../lib/validator";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const TIMEOUT_MS = 30000;

async function fetchWithTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

export class GroqProvider implements AIProvider {
  readonly name = "groq";
  private apiKey: string;
  private model: string;

  constructor(apiKey = process.env["GROQ_API_KEY"] ?? "", model = process.env["GROQ_MODEL"] ?? "llama-3.3-70b-versatile") {
    this.apiKey = apiKey;
    this.model = model;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 10;
  }

  async analyzeConversation(conversation: string): Promise<AnalysisResult> {
    if (!this.isConfigured()) throw new Error("Groq no configurado");
    const body = {
      model: this.model,
      temperature: 0.2,
      max_tokens: 2000,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(conversation) },
      ],
    };
    let res: Response;
    try {
      res = await fetchWithTimeout(
        GROQ_URL,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
          body: JSON.stringify(body),
        },
        TIMEOUT_MS
      );
    } catch (e) {
      const err = e as Error;
      if (err.name === "AbortError") {
        const t = new Error("Groq timeout");
        (t as unknown as Record<string, unknown>)["status"] = 504;
        throw t;
      }
      throw e;
    }
    if (!res.ok) {
      const err = new Error(`Groq HTTP ${res.status}`);
      (err as unknown as Record<string, unknown>)["status"] = res.status;
      throw err;
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content ?? "";
    if (!content) throw new Error("Groq devolvió respuesta vacía");
    const parsed = extractJson(content);
    return validateAnalysisResult(parsed, this.name);
  }
}

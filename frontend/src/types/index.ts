// Tipos del frontend (reflejan el contrato del backend).

export type OpportunityPriority = "high" | "medium" | "low";

export type OpportunityType =
  | "high_intent"
  | "abandoned_quote"
  | "follow_up"
  | "reactivation"
  | "other_opportunity";

// Refleja ALLOWED_ACTIONS del backend (únicos valores que la API puede devolver).
export type RecommendedAction = "follow_up" | "send_quote" | "reactivate" | "schedule" | "none";

export interface Opportunity {
  id: string;
  clientLabel: string;
  priority: OpportunityPriority;
  type: OpportunityType;
  intent: number;
  reason: string;
  lastInteraction: string;
  recommendedAction: RecommendedAction;
  suggestedMessage: string;
}

export interface AnalysisSummary {
  high: number;
  medium: number;
  low: number;
  total: number;
}

export interface AnalysisResult {
  opportunities: Opportunity[];
  summary: AnalysisSummary;
  analyzedAt: string;
  provider: string;
}

export interface AnalyzeMeta {
  provider: string;
  messagesParsed: number;
  participants: number;
  piiReplacements: number;
  wasFiltered: boolean;
  signalsFound: string[];
}

export interface AnalyzeResponse {
  result: AnalysisResult;
  meta: AnalyzeMeta;
}

export interface BackendConfig {
  groqConfigured: boolean;
  openrouterConfigured: boolean;
  localFallbackEnabled: boolean;
  maxInputChars: number;
  betaPriceMXN: number;
  betaPlanId: string;
}

export const PRIORITY_LABEL: Record<OpportunityPriority, string> = {
  high: "Alta prioridad",
  medium: "Prioridad media",
  low: "Prioridad baja",
};

export const TYPE_LABEL: Record<OpportunityType, string> = {
  high_intent: "Alta intención de compra",
  abandoned_quote: "Cotización sin seguimiento",
  follow_up: "Seguimiento pendiente",
  reactivation: "Cliente reactivable",
  other_opportunity: "Requiere atención",
};

export const RECOMMENDED_ACTION_LABEL: Record<RecommendedAction, string> = {
  follow_up: "Hacer seguimiento.",
  send_quote: "Enviar cotización.",
  reactivate: "Reactivar al cliente.",
  schedule: "Agendar cita o llamada.",
  none: "Sin acción requerida.",
};

const GENERIC_ACTION_LABEL = "Hacer seguimiento.";

/** Etiqueta de la acción recomendada. Valores ausentes o desconocidos usan el genérico existente. */
export function recommendedActionLabel(action: string | undefined | null): string {
  if (!action) return GENERIC_ACTION_LABEL;
  return (RECOMMENDED_ACTION_LABEL as Record<string, string>)[action] ?? GENERIC_ACTION_LABEL;
}

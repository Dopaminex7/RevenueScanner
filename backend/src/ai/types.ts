// Tipos compartidos del dominio de análisis.
// El frontend duplica estos tipos de forma intencional para no acoplar builds.

export type OpportunityPriority = "high" | "medium" | "low";

export type OpportunityType =
  | "high_intent"
  | "abandoned_quote"
  | "follow_up"
  | "reactivation"
  | "other_opportunity";

export type RecommendedAction = "follow_up" | "send_quote" | "reactivate" | "schedule" | "none";

export interface Opportunity {
  id: string;
  clientLabel: string;
  priority: OpportunityPriority;
  type: OpportunityType;
  /** 0..1 */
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

export interface AIProvider {
  readonly name: string;
  /** true si tiene credenciales/config para operar */
  isConfigured(): boolean;
  analyzeConversation(conversation: string): Promise<AnalysisResult>;
}

export const ALLOWED_PRIORITIES: OpportunityPriority[] = ["high", "medium", "low"];

export const ALLOWED_TYPES: OpportunityType[] = [
  "high_intent",
  "abandoned_quote",
  "follow_up",
  "reactivation",
  "other_opportunity",
];

export const ALLOWED_ACTIONS: RecommendedAction[] = [
  "follow_up",
  "send_quote",
  "reactivate",
  "schedule",
  "none",
];

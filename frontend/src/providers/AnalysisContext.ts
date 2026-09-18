import { createContext, useContext } from "react";
import type { AnalyzeResponse } from "../types";

// Contexto ligero para compartir el último análisis sin prop-drilling.
// La persistencia vive en sessionStorage (ver hooks/useAnalysis).
export const AnalysisContext = createContext<AnalyzeResponse | null>(null);

export function useLastAnalysis(): AnalyzeResponse | null {
  return useContext(AnalysisContext);
}

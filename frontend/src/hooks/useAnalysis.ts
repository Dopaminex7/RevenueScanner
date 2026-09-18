import { useCallback, useState } from "react";
import { runAnalysis } from "../services/analysisService";
import type { AnalyzeResponse } from "../types";

export type AnalysisStatus = "idle" | "loading" | "success" | "error";

const LOADING_STEPS = [
  "Detectando intención de compra",
  "Buscando cotizaciones",
  "Identificando seguimientos pendientes",
  "Buscando oportunidades de reactivación",
];

export function useAnalysis() {
  const [status, setStatus] = useState<AnalysisStatus>("idle");
  const [data, setData] = useState<AnalyzeResponse | null>(() => {
    try {
      const raw = sessionStorage.getItem("rs:last-analysis");
      return raw ? (JSON.parse(raw) as AnalyzeResponse) : null;
    } catch {
      return null;
    }
  });
  const [error, setError] = useState<string>("");
  const [stepIndex, setStepIndex] = useState(0);

  const run = useCallback(async (text: string) => {
    setStatus("loading");
    setError("");
    setStepIndex(0);
    const timer = window.setInterval(() => {
      setStepIndex((i) => (i + 1) % LOADING_STEPS.length);
    }, 1400);
    try {
      const res = await runAnalysis(text);
      setData(res);
      try {
        sessionStorage.setItem("rs:last-analysis", JSON.stringify(res));
      } catch {
        // almacenamiento no disponible; el flujo sigue funcionando
      }
      setStatus("success");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Ocurrió un error. Inténtalo de nuevo.");
      setStatus("error");
    } finally {
      window.clearInterval(timer);
    }
  }, []);

  const reset = useCallback(() => {
    setStatus("idle");
    setError("");
  }, []);

  return { status, data, error, stepIndex, loadingSteps: LOADING_STEPS, run, reset };
}

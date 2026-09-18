import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HelpExport } from "../components/HelpExport";
import { ErrorState, LoadingSteps } from "../components/States";
import { useAnalysis } from "../hooks/useAnalysis";
import { fetchConfig } from "../lib/api";
import type { BackendConfig } from "../types";
import { MAX_TEXT_CHARS, readFileAsText, validateFile, validateText } from "../utils/validation";

const SAMPLE = `12/08/2026, 10:35 - Cliente: Hola, ¿cuánto cuesta el paquete básico?\n12/08/2026, 10:37 - Mi negocio: Hola, cuesta $1,200 e incluye instalación\n12/08/2026, 10:38 - Cliente: ¿Tienen disponible para esta semana?\n12/08/2026, 10:40 - Mi negocio: Sí, tenemos espacio el jueves y viernes\n12/08/2026, 10:42 - Cliente: Me interesa, ¿me pasas los datos para pagar?\n12/08/2026, 10:45 - Mi negocio: Claro, te los mando en un momento\n`;

export function AnalyzePage() {
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [localError, setLocalError] = useState("");
  const [config, setConfig] = useState<BackendConfig | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { status, error, stepIndex, loadingSteps, run, reset } = useAnalysis();
  const navigate = useNavigate();

  useEffect(() => {
    fetchConfig().then(setConfig);
  }, []);

  useEffect(() => {
    if (status === "success") navigate("/resultados");
  }, [status, navigate]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const err = validateFile(file);
    if (err) {
      setLocalError(err);
      return;
    }
    setLocalError("");
    try {
      const content = await readFileAsText(file);
      const v = validateText(content);
      if (v) {
        setLocalError(v);
        return;
      }
      setText(content.slice(0, MAX_TEXT_CHARS));
      setFileName(file.name);
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : "No pudimos leer el archivo.");
    }
  }

  async function submit(value: string) {
    reset();
    const v = validateText(value);
    if (v) {
      setLocalError(v);
      return;
    }
    setLocalError("");
    await run(value);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submit(text);
  }

  const loading = status === "loading";

  return (
    <div className="container narrow">
      <h1>Analiza una conversación gratis</h1>
      <p className="lede small">
        Pega el texto o sube tu archivo <strong>.txt</strong> exportado. Sin conectar tu cuenta de WhatsApp.
      </p>

      {config && !config.groqConfigured && !config.openrouterConfigured && config.localFallbackEnabled && (
        <p className="notice" role="note">
          Aviso: el servicio de análisis está en modo preliminar, por lo que los resultados pueden ser básicos.
          Inténtalo de nuevo más tarde para el análisis completo.
        </p>
      )}

      <form onSubmit={onSubmit} className="card analyze-form">
        <label htmlFor="conversation">Opción A — Pegar conversación</label>
        <textarea
          id="conversation"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Pega aquí tu conversación exportada de WhatsApp…"
          rows={10}
          maxLength={MAX_TEXT_CHARS}
          disabled={loading}
        />
        <div className="row-between">
          <small className="muted">
            {text.length.toLocaleString("es-MX")} / {MAX_TEXT_CHARS.toLocaleString("es-MX")} caracteres
          </small>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            disabled={loading}
            onClick={() => setText(SAMPLE)}
          >
            Usar ejemplo
          </button>
        </div>

        <div className="divider">o</div>

        <label htmlFor="file">Opción B — Subir archivo .txt</label>
        <input
          ref={fileRef}
          id="file"
          type="file"
          accept=".txt,text/plain"
          disabled={loading}
          onChange={(e) => onFile(e.target.files?.[0])}
        />
        {fileName && <small className="muted">Archivo: {fileName}</small>}
        <small className="muted">Máximo 2 MB. Solo archivos .txt.</small>

        {localError && (
          <p className="field-error" role="alert">
            {localError}
          </p>
        )}

        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={loading || text.trim().length < 20}>
          {loading ? "Analizando…" : "Analizar conversación"}
        </button>
      </form>

      {loading && (
        <div className="stack">
          <LoadingSteps steps={["Analizando conversación...", ...loadingSteps]} active={Math.min(stepIndex + 1, loadingSteps.length)} />
        </div>
      )}

      {status === "error" && (
        <div className="stack">
          <ErrorState message={error} onRetry={() => submit(text)} />
        </div>
      )}

      <div className="stack">
        <HelpExport />
      </div>

      <p className="muted small center">
        Tú decides qué conversación analizar. Evita compartir información personal que no sea necesaria.
      </p>
    </div>
  );
}

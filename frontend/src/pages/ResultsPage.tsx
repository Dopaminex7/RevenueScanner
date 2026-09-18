import { useState } from "react";
import { Link } from "react-router-dom";
import { OpportunityCard, SummaryBar } from "../components/Opportunity";
import { EmptyState } from "../components/States";
import { providerLabel } from "../lib/format";

function loadLast(): import("../types").AnalyzeResponse | null {
  try {
    const raw = sessionStorage.getItem("rs:last-analysis");
    return raw ? (JSON.parse(raw) as import("../types").AnalyzeResponse) : null;
  } catch {
    return null;
  }
}

export function ResultsPage() {
  const [data] = useState(loadLast);

  if (!data) {
    return (
      <div className="container narrow">
        <div className="card state-card">
          <h1>Sin resultados todavía</h1>
          <p className="muted">Primero analiza una conversación para ver oportunidades.</p>
          <Link to="/analizar" className="btn btn-primary">
            Analizar conversación
          </Link>
        </div>
      </div>
    );
  }

  const { result, meta } = data;
  const empty = result.opportunities.length === 0;

  return (
    <div className="container">
      <p className="eyebrow">ANÁLISIS COMPLETADO</p>
      <h1>Oportunidades detectadas</h1>
      <p className="muted">
        {providerLabel(result.provider)} · {meta.messagesParsed} mensajes analizados
        {meta.wasFiltered ? " (se priorizaron los mensajes más relevantes)" : ""}.
      </p>

      {!empty && <SummaryBar high={result.summary.high} medium={result.summary.medium} low={result.summary.low} />}

      {empty ? (
        <EmptyState />
      ) : (
        <div className="results-grid">
          {result.opportunities.map((o) => (
            <OpportunityCard key={o.id} opp={o} />
          ))}
        </div>
      )}

      <section className="card paywall" aria-labelledby="paywall-title">
        <div>
          <h2 id="paywall-title">Acceso anticipado</h2>
          <p className="muted">
            El análisis de una conversación ya funciona gratis. Estamos preparando el análisis completo,
            con más conversaciones e historial. Precio previsto:{" "}
            <strong>$99 MXN pago único</strong> (sin suscripción).
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-lg" disabled>
          Próximamente
        </button>
      </section>

      <div className="cta-row">
        <Link to="/analizar" className="btn btn-ghost">
          Analizar otra conversación
        </Link>
      </div>
    </div>
  );
}

import { Link, useParams } from "react-router-dom";
import { PriorityBadge } from "../components/Opportunity";
import { TYPE_LABEL, recommendedActionLabel } from "../types";
import { formatIntent } from "../lib/format";
import { useCopy } from "../hooks/useCopy";

function loadLast(): import("../types").AnalyzeResponse | null {
  try {
    const raw = sessionStorage.getItem("rs:last-analysis");
    return raw ? (JSON.parse(raw) as import("../types").AnalyzeResponse) : null;
  } catch {
    return null;
  }
}

export function OpportunityDetailPage() {
  const { id } = useParams();
  const data = loadLast();
  const opp = data?.result.opportunities.find((o) => o.id === id);
  const { copied, failed, copy } = useCopy();

  if (!opp) {
    return (
      <div className="container narrow">
        <div className="card state-card">
          <h1>Oportunidad no encontrada</h1>
          <p className="muted">Vuelve a los resultados o analiza una conversación nueva.</p>
          <div className="cta-row">
            <Link to="/resultados" className="btn btn-secondary">
              Ver resultados
            </Link>
            <Link to="/analizar" className="btn btn-primary">
              Analizar
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container narrow">
      <Link to="/resultados" className="back-link">
        ← Volver a resultados
      </Link>
      <article className="card detail-card">
        <h1>{opp.clientLabel}</h1>
        <PriorityBadge priority={opp.priority} />
        <dl className="detail-list">
          <div>
            <dt>Intención</dt>
            <dd>{formatIntent(opp.intent)}</dd>
          </div>
          <div>
            <dt>Tipo</dt>
            <dd>{TYPE_LABEL[opp.type]}</dd>
          </div>
          <div>
            <dt>Motivo</dt>
            <dd>{opp.reason}</dd>
          </div>
          <div>
            <dt>Última interacción</dt>
            <dd>{opp.lastInteraction}</dd>
          </div>
          <div>
            <dt>Recomendación</dt>
            <dd>{recommendedActionLabel(opp.recommendedAction)}</dd>
          </div>
        </dl>
        <h2>Mensaje sugerido</h2>
        <blockquote className="suggested">{opp.suggestedMessage}</blockquote>
        <button type="button" className={`btn btn-primary btn-block ${copied ? "btn-success" : ""}`} onClick={() => copy(opp.suggestedMessage)}>
          {copied ? "✓ Copiado al portapapeles" : "Copiar mensaje"}
        </button>
        {failed && (
          <p className="field-error" role="alert">
            No se pudo copiar automáticamente. Selecciónalo y cópialo manualmente.
          </p>
        )}
        <p className="muted small">
          Revísalo antes de enviarlo y adáptalo a tu tono. No incluye datos inventados: solo usa lo observado en el
          chat.
        </p>
      </article>
    </div>
  );
}

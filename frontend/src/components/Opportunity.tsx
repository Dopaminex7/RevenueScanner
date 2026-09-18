import { Link } from "react-router-dom";
import type { Opportunity } from "../types";
import { PRIORITY_LABEL, TYPE_LABEL, recommendedActionLabel } from "../types";
import { formatIntent } from "../lib/format";

export function PriorityBadge({ priority }: { priority: Opportunity["priority"] }) {
  const icon = priority === "high" ? "🔥" : priority === "medium" ? "🟡" : "🔵";
  return (
    <span className={`badge badge-${priority}`}>
      <span aria-hidden="true">{icon}</span> {PRIORITY_LABEL[priority].toUpperCase()}
    </span>
  );
}

export function OpportunityCard({ opp }: { opp: Opportunity }) {
  return (
    <article className="card opp-card">
      <div className="opp-top">
        <h3>{opp.clientLabel}</h3>
        <PriorityBadge priority={opp.priority} />
      </div>
      <p className="opp-type">{TYPE_LABEL[opp.type]}</p>
      <p className="opp-intent">
        Intención: <strong>{formatIntent(opp.intent)}</strong>
      </p>
      <p className="opp-reason">{opp.reason}</p>
      <p className="muted small">Última interacción: {opp.lastInteraction}</p>
      <p className="muted small">Recomendación: {recommendedActionLabel(opp.recommendedAction)}</p>
      <Link to={`/oportunidad/${opp.id}`} className="btn btn-secondary btn-block">
        Ver oportunidad
      </Link>
    </article>
  );
}

export function SummaryBar({ high, medium, low }: { high: number; medium: number; low: number }) {
  return (
    <div className="summary-bar" role="status" aria-live="polite">
      <div className="summary-item">
        <span aria-hidden="true">🔥</span>
        <strong>{high}</strong> <span>oportunidades</span>
      </div>
      <div className="summary-item">
        <span aria-hidden="true">🟡</span>
        <strong>{medium}</strong> <span>seguimientos</span>
      </div>
      <div className="summary-item">
        <span aria-hidden="true">🔵</span>
        <strong>{low}</strong> <span>reactivables</span>
      </div>
    </div>
  );
}

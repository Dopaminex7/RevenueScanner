export function LoadingSteps({ steps, active }: { steps: string[]; active: number }) {
  return (
    <div className="card loading-card" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <h3>Analizando conversación…</h3>
      <ul className="loading-steps">
        {steps.map((s, i) => (
          <li key={s} className={i === active ? "active" : i < active ? "done" : ""}>
            {i < active ? "✓ " : ""}
            {s}
            {i === active ? "…" : ""}
          </li>
        ))}
      </ul>
      <p className="muted small">Esto suele tardar unos segundos. No cierres esta pantalla.</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card state-card" role="alert">
      <h3>No pudimos completar el análisis</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          Intentar de nuevo
        </button>
      )}
    </div>
  );
}

export function EmptyState() {
  return (
    <div className="card state-card">
      <h3>No encontramos oportunidades claras en esta conversación.</h3>
      <p className="muted">
        Esto no significa que no exista una venta; simplemente no encontramos señales suficientes.
      </p>
      <p className="muted small">Prueba con una conversación donde el cliente haya pedido precio, disponibilidad o cotización.</p>
    </div>
  );
}

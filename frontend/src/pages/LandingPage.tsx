import { Link } from "react-router-dom";

const BENEFITS = [
  { icon: "🔥", title: "Alta intención de compra", desc: "Detecta clientes que preguntaron precio y disponibilidad." },
  { icon: "🟡", title: "Cotizaciones sin seguimiento", desc: "Encuentra cotizaciones que se quedaron sin respuesta." },
  { icon: "🔵", title: "Clientes reactivables", desc: "Identifica conversaciones pausadas que podrías retomar." },
  { icon: "💬", title: "Necesitan atención", desc: "Prioriza los chats con preguntas abiertas o sin cierre." },
];

const DEMO_OPPS = [
  {
    client: "Cliente demo 1",
    badge: "🔥 ALTA PRIORIDAD",
    intent: "82%",
    reason: "Preguntó precio, confirmó disponibilidad y manifestó intención de comprar esta semana.",
    last: "9 días atrás",
  },
  {
    client: "Cliente demo 2",
    badge: "🟡 PRIORIDAD MEDIA",
    intent: "64%",
    reason: "Pidió cotización de $8,500 (dato ficticio de ejemplo) y no hubo seguimiento posterior.",
    last: "4 días atrás",
  },
  {
    client: "Cliente demo 3",
    badge: "🔵 PRIORIDAD BAJA",
    intent: "41%",
    reason: "Conversación pausada con interés vago; podría reactivarse con un mensaje amable.",
    last: "21 días atrás",
  },
];

export function LandingPage() {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">Para negocios que venden por WhatsApp · México y LATAM</p>
            <h1>¿Cuántas ventas estás dejando escapar en WhatsApp?</h1>
            <p className="lede">
              Revenue Scanner analiza tus conversaciones y encuentra clientes que podrían necesitar seguimiento.
            </p>
            <div className="cta-row">
              <Link to="/analizar" className="btn btn-primary btn-lg">
                Analiza una conversación gratis
              </Link>
              <Link to="/como-funciona" className="btn btn-ghost btn-lg">
                ¿Cómo funciona?
              </Link>
            </div>
            <ul className="trust-list">
              <li>Sin conectar tu cuenta</li>
              <li>Sin QR ni contraseñas</li>
              <li>Tú decides qué analizar</li>
            </ul>
          </div>
          <div className="hero-panel" aria-hidden="true">
            <div className="hero-card">
              <p className="hero-card-title">ANÁLISIS COMPLETADO</p>
              <p className="hero-nums">🔥 7 oportunidades · 🟡 12 seguimientos · 🔵 4 reactivables</p>
              <div className="hero-mini">
                <p>
                  <strong>Cliente #23</strong> <span>· 🔥 ALTA · 82%</span>
                </p>
                <p className="muted small">Preguntó precio, confirmó disponibilidad…</p>
              </div>
              <div className="hero-mini">
                <p>
                  <strong>Cliente #41</strong> <span>· 🟡 MEDIA · 64%</span>
                </p>
                <p className="muted small">Pidió cotización y no hubo seguimiento…</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <h2>Lo que detecta por ti</h2>
          <div className="benefit-grid">
            {BENEFITS.map((b) => (
              <div key={b.title} className="card benefit">
                <p className="benefit-icon" aria-hidden="true">
                  {b.icon}
                </p>
                <h3>{b.title}</h3>
                <p className="muted">{b.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="container">
          <div className="demo-head">
            <h2>Así se ven los resultados</h2>
            <span className="demo-badge">DEMO — DATOS FICTICIOS</span>
          </div>
          <p className="muted">Ejemplo ilustrativo con datos inventados. Tus resultados reales aparecerán al analizar.</p>
          <div className="demo-stats">
            <div>
              <strong>1,847</strong>
              <span>conversaciones</span>
            </div>
            <div>
              <strong>🔥 8</strong>
              <span>oportunidades</span>
            </div>
            <div>
              <strong>🟡 17</strong>
              <span>seguimientos</span>
            </div>
            <div>
              <strong>🔵 5</strong>
              <span>reactivaciones</span>
            </div>
          </div>
          <div className="demo-grid">
            {DEMO_OPPS.map((d) => (
              <article key={d.client} className="card">
                <h3>{d.client}</h3>
                <p className="demo-priority">{d.badge}</p>
                <p>
                  Intención: <strong>{d.intent}</strong>
                </p>
                <p className="muted">{d.reason}</p>
                <p className="muted small">Última interacción: {d.last}.</p>
              </article>
            ))}
          </div>
          <div className="cta-row">
            <Link to="/analizar" className="btn btn-primary">
              Probar con mi conversación
            </Link>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container steps">
          <h2>En 3 pasos</h2>
          <ol className="steps-list">
            <li>
              <strong>1. Pega o sube</strong>
              <span className="muted">Tu exportación .txt o el texto del chat.</span>
            </li>
            <li>
              <strong>2. Analizamos</strong>
              <span className="muted">Detectamos intención, cotizaciones y seguimientos.</span>
            </li>
            <li>
              <strong>3. Da seguimiento</strong>
              <span className="muted">Copia el mensaje sugerido y retoma la venta.</span>
            </li>
          </ol>
        </div>
      </section>
    </>
  );
}

import { Link } from "react-router-dom";
import { HelpExport } from "../components/HelpExport";

export function HowItWorksPage() {
  return (
    <div className="container narrow">
      <h1>¿Cómo funciona?</h1>
      <ol className="steps-list">
        <li>
          <strong>1. Exporta o copia tu chat</strong>
          <span className="muted">Desde WhatsApp, sin conectar tu cuenta, sin QR y sin contraseñas.</span>
        </li>
        <li>
          <strong>2. Pégalo o sube el .txt</strong>
          <span className="muted">Procesamos el texto, protegemos datos personales y preseleccionamos lo relevante.</span>
        </li>
        <li>
          <strong>3. Recibe oportunidades</strong>
          <span className="muted">
            La IA detecta posible intención de compra, cotizaciones sin seguimiento y clientes reactivables.
          </span>
        </li>
        <li>
          <strong>4. Da seguimiento</strong>
          <span className="muted">Copia el mensaje sugerido y retoma la conversación en WhatsApp.</span>
        </li>
      </ol>
      <div className="cta-row">
        <Link to="/analizar" className="btn btn-primary btn-lg">
          Analiza una conversación gratis
        </Link>
      </div>
      <div className="stack">
        <HelpExport />
      </div>
      <section className="card">
        <h2>Límites honestos</h2>
        <ul className="honest-list">
          <li>Detectamos <em>posibles</em> oportunidades, no ventas perdidas con certeza.</li>
          <li>La IA no inventa precios ni mensajes: si un dato no está en el chat, no aparece.</li>
          <li>La anonimización reduce exposición pero no es perfecta: evita subir datos sensibles.</li>
        </ul>
      </section>
    </div>
  );
}

export function HelpExport({ compact = false }: { compact?: boolean }) {
  return (
    <section className={`card help-card ${compact ? "compact" : ""}`} aria-labelledby="export-help-title">
      <h2 id="export-help-title">¿Cómo exporto un chat de WhatsApp?</h2>
      <p className="muted">
        Exporta el chat <strong>sin medios</strong>. No necesitas conectar tu cuenta ni escanear ningún QR.
      </p>
      <div className="help-grid">
        <div>
          <h3>Android</h3>
          <ol>
            <li>Abre el chat que quieres analizar.</li>
            <li>Toca el nombre del contacto o grupo (arriba).</li>
            <li>Baja y toca <strong>Exportar chat</strong>.</li>
            <li>Elige <strong>Sin medios</strong>.</li>
            <li>Guarda el archivo <strong>.txt</strong> y súbelo aquí.</li>
          </ol>
        </div>
        <div>
          <h3>iPhone</h3>
          <ol>
            <li>Abre el chat que quieres analizar.</li>
            <li>Toca el nombre del contacto o grupo (arriba).</li>
            <li>Baja y toca <strong>Exportar chat</strong>.</li>
            <li>Elige <strong>Sin medios</strong>.</li>
            <li>Guárdalo en Archivos y sube el <strong>.txt</strong> aquí.</li>
          </ol>
        </div>
      </div>
      <p className="muted small">
        Consejo de privacidad: evita incluir fotos, identificaciones o datos bancarios. Solo se analiza el texto que tú
        decidas pegar o subir.
      </p>
    </section>
  );
}

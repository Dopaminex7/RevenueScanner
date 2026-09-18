export function PrivacyPage() {
  return (
    <div className="container narrow legal">
      <h1>Privacidad</h1>
      <p className="muted">Última actualización: septiembre 2026.</p>
      <h2>Tú decides qué analizar</h2>
      <p>
        Revenue Scanner <strong>no necesita que conectes tu cuenta de WhatsApp</strong>. Solo analizamos el texto que
        tú decides pegar o el archivo .txt que tú decides subir.
      </p>
      <h2>Qué hacemos con tu texto</h2>
      <ul>
        <li>Procesamos la conversación en memoria para generar el análisis y no la guardamos innecesariamente.</li>
        <li>
          Antes de llamar al proveedor de IA aplicamos una capa de protección que intenta reemplazar nombres,
          teléfonos, correos y direcciones. Es una capa adicional, <strong>no una anonimización perfecta</strong>.
        </li>
        <li>
          Para generar el análisis, el texto (ya filtrado) se envía a un proveedor de IA (Groq como principal,
          OpenRouter como respaldo restringido a modelos aprobados). Revisa también sus políticas vigentes.
        </li>
        <li>No te pedimos la contraseña de WhatsApp ni accedemos a tus chats por nuestra cuenta.</li>
      </ul>
      <h2>Lo que te pedimos</h2>
      <ul>
        <li>
          <strong>Evita compartir información personal que no sea necesaria</strong> (identificaciones, datos
          bancarios, direcciones exactas, fotos).
        </li>
        <li>Exporta tus chats <strong>sin medios</strong>.</li>
        <li>Solo analiza conversaciones donde tengas permiso para usar los datos con fines comerciales.</li>
      </ul>
      <h2>Tus derechos</h2>
      <p>
        Si quieres ejercer derechos ARCO (acceso, rectificación, cancelación u oposición) o tienes dudas, escríbenos
        desde la página de contacto.
      </p>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="container narrow legal">
      <h1>Términos</h1>
      <p className="muted">Última actualización: septiembre 2026.</p>
      <h2>El servicio</h2>
      <p>
        Revenue Scanner analiza texto exportado de WhatsApp y sugiere <strong>posibles</strong> oportunidades
        comerciales. Los resultados son orientativos y no garantizan ventas ni afirman pérdidas con certeza.
      </p>
      <h2>Uso aceptable</h2>
      <ul>
        <li>No subas contenido ilegal ni datos de terceros sin permiso.</li>
        <li>No intentes abusar del servicio (spam, reventa automatizada, evasión de límites).</li>
        <li>Podemos limitar el uso para proteger la plataforma (límites de tamaño y frecuencia).</li>
      </ul>
      <h2>Pagos beta</h2>
      <p>
        El precio beta es de <strong>$99 MXN pago único</strong> (sin suscripción). La integración de pago se habilitará
        próximamente; mientras tanto el análisis gratuito funciona con normalidad.
      </p>
      <h2>Responsabilidad</h2>
      <p>
        El servicio se ofrece “tal cual”. Tú eres responsable de revisar los mensajes sugeridos antes de enviarlos y de
        cumplir la normativa aplicable (incluida la Ley Federal de Protección de Datos Personales en Posesión de los
        Particulares en México).
      </p>
    </div>
  );
}

export function ContactPage() {
  return (
    <div className="container narrow legal">
      <h1>Contacto</h1>
      <p className="muted">¿Dudas, errores o sugerencias? Te leemos.</p>
      <div className="card">
        <p>
          Escríbenos a <strong>hola@revenuescanner.mx</strong>
        </p>
        <p className="muted small">
          Incluye qué esperabas, qué pasó y (sin datos sensibles) los pasos para reproducirlo. No nos envíes
          conversaciones completas por correo a menos que sea necesario y sin datos personales.
        </p>
      </div>
      <h2>Preguntas frecuentes</h2>
      <ul>
        <li>
          <strong>¿Necesito conectar WhatsApp?</strong> No. Solo pega texto o sube el .txt.
        </li>
        <li>
          <strong>¿Funciona en iPhone y Android?</strong> Sí, aceptamos las exportaciones estándar de ambos.
        </li>
        <li>
          <strong>¿Mis chats se publican?</strong> No. Solo se procesa lo que tú envías a analizar.
        </li>
      </ul>
    </div>
  );
}

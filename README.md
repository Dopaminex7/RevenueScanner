# Revenue Scanner

**Encuentra las ventas que estás dejando escapar en WhatsApp.**

Analiza conversaciones exportadas de WhatsApp y detecta posibles oportunidades comerciales que podrían necesitar
seguimiento. Sin conectar tu cuenta, sin QR, sin contraseñas: solo pega texto o sube el `.txt`.

## Requisitos

- Node.js 20+ y npm

## Uso en desarrollo

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env   # agrega GROQ_API_KEY para IA real (opcional: funciona con análisis local)
npm run dev            # http://localhost:3001

# 2. Frontend (otra terminal)
cd frontend
npm install
npm run dev            # http://localhost:5173
```

Sin `GROQ_API_KEY` el sistema usa el analizador heurístico local (marcado como
"Análisis preliminar local"). Con la key configurada, Groq es el proveedor principal
y OpenRouter (solo modelos aprobados) el respaldo.

## Verificación

```bash
cd backend && npm run typecheck && npm run build
cd ../frontend && npm run typecheck && npm run build
```

## Estructura

- `backend/src/lib` — parser WhatsApp, PII scrubber, filtro de relevancia, validador
- `backend/src/ai` — orchestrator + proveedores (Groq, OpenRouter restringido, heurístico local)
- `backend/src/routes` — `POST /api/analyze`, `GET /api/health`, `GET /api/config`
- `backend/src/payments` — abstracción de pagos ($99 MXN pago único, integración pendiente)
- `frontend/src/pages` — landing, analizar, resultados, detalle, ayuda, privacidad, términos, contacto
- `frontend/src/components|hooks|services|lib|types|utils|providers|styles` — UI + lógica separadas

# Revenue Scanner — SESSION.md
Bitácora de sesión para retomar el trabajo otro día. Última actualización: 17/09/2026 (noche).

## 1. Qué es
SaaS **Revenue Scanner**: "Encuentra las ventas que estás dejando escapar en WhatsApp."
Analiza exportaciones `.txt` de WhatsApp (texto pegado o archivo) y detecta posibles
oportunidades comerciales. Sin conectar cuentas, sin QR, sin API de WhatsApp. MX/LATAM.

## 2. Estado global
- **MVP funcional, auditado y con suite verde: 170/170 tests** (Vitest, backend).
- Typecheck + build limpios (backend y frontend).
- Groq operativo como provider principal (`openai/gpt-oss-120b`); OpenRouter respaldo
  restringido (allowlist + `data_collection: "deny"`); heurístico local como último recurso.
- Pre-launch: 2 bloqueantes identificados → F-02 resuelto por decisión (topología B),
  F-01 pendiente de 1 línea (`trust proxy`) cuando se conozca N.
- Decisiones de deploy tomadas: backend en **Railway**, frontend independiente
  (Cloudflare), `api.<dominio>` separado. Nada desplegado todavía.
- **Pagos NO implementados** (stub honesto + paywall honestizado).

## 3. Arquitectura
```text
POST /api/analyze {text}
  ↓ rate-limit (30/15min) → validación (20–200k chars)
  ↓ parser (Android/iPhone/multilínea) → filterRelevant → scrubPii
  ↓ AIOrchestrator [groq → openrouter → local] → validateAnalysisResult
  ↓ {result, meta} | 400/404/429/503 genéricos
```
- Único call-site a IA: `backend/src/routes/analyze.ts:48` con texto anonimizado.
- Frontend React+Vite: `/`, `/analizar`, `/resultados`, `/oportunidad/:id`,
  `/como-funciona`, `/privacidad`, `/terminos`, `/contacto`. Llama solo a `/api/*`
  mismo origen (salvo `VITE_API_URL` en build).
- Clave: `backend/.env` existe con `GROQ_API_KEY` real + `GROQ_MODEL=openai/gpt-oss-120b`.
  **Jamás commitear, mostrar ni imprimir.** `.gitignore` lo cubre. No hay repo git aún.

## 4. Historial de fases (qué se hizo y en qué orden)
1. `prompt.txt` — MVP completo desde cero (28 secciones).
2. `prompt2.txt` — validación de integración IA (sin cambios).
3. `prompt3/4.txt` — prueba real Groq (falló por modelo deprecado; no se inventó éxito).
4. `nuevoprompt4.txt` — con `GROQ_MODEL=openai/gpt-oss-120b`: Groq ✅ real.
5. `prompt5/6/7.txt` — auditoría + diseño + implementación de endurecimiento scrubber
   (RFC/CURP→`[TAX_ID]`, IPv4→`[IP]`, email sin TLD) + Vitest + 18 tests.
6. `prompt8/9.txt` — investigación y fix CLABE (`(?<!\d)/(?!\d)` en `PHONE_RE`).
7. `prompt10/11.txt` — auditoría y fix de direcciones en 2 niveles (A/B + corroborador).
8. `prompt12/13/14.txt` — auditoría E2E, alias de participantes + email Unicode, fixes aplicados.
9. `audit/audit2.txt` — privacidad E2E; Groq 404 por refusal ante injection (contenido) + reporte.
10. `fix.txt` — `recommendedAction` real en UI (mapa + fallback genérico).
11. `fixmobil.txt` — header responsive con wrap (solo CSS).
12. `suit/base/test/testapi/PII.txt` — suite Fases 1-4: validator(31), parser(13),
    relevance(7), orchestrator(12), API(10), rate-limit(2), pii-flow(7) + wiring(3) +
    providers-tail(7). Total **170/170**.
13. `finalsuite.txt` — auditoría de la suite (sin cambios).
14. `smoke.txt` — Groq estable (200, ~724 ms).
15. `readlines.txt` — product readiness (sin cambios).
16. `prelaunch.txt` — 4 fixes UX (fetch amigable, retry real, feedback copy, aviso neutral).
17. `paywall/pagos.txt` — paywall honestizado ("Acceso anticipado", botón deshabilitado);
    plumbing de pagos auditado (muerto en FE, stub en BE, sin PSP).
18. `launchfinal.txt` — pre-launch: 0 críticos; HIGH = trust proxy + topología deploy.
19. `deploy/trust/railway.txt` — topología B elegida; hosting NO definido → trust proxy
    NO implementado (inventar N estaba prohibido); backend listo para Railway.

## 5. Archivos clave
- `backend/src/lib/{parser,scrubber,relevanceFilter,validator}.ts` + 4 `.test.ts`
- `backend/src/ai/{orchestrator.ts,types.ts,prompt.ts,providers/*.ts}` + 2 `.test.ts`
- `backend/src/routes/{analyze.ts,index:102}` + 4 `.test.ts` (analyze, ratelimit, pii-flow, wiring)
- `backend/src/{index.ts,middleware/security.ts,payments/payments.ts}`
- `frontend/src/{pages,components,hooks,lib,types,utils,styles}` (sin tests por decisión)
- Prompts de trabajo: `prompt*.txt`, `audit*.txt`, `fix*.txt`, `suit/base/test/testapi/PII/finalsuite/smoke/readlines/prelaunch/paywall/pagos/launchfinal/deploy/trust/railway/auditdeploy.txt`

## 6. Pendiente (autorizaciones necesarias, nada implementado)
1. **`trust proxy`**: 1 línea en `backend/src/index.ts` cuando se conozca N
   (1 = solo Cloudflare, 2 = +router de hosting). Jamás `true`.
2. **Deploy Railway backend** (Root Directory `backend/`, vars `GROQ_API_KEY/MODEL`,
   `FRONTEND_URL`, `ALLOW_LOCAL_FALLBACK`; health `/api/health`).
3. **Frontend**: build con `VITE_API_URL`, hosting + `_redirects` SPA fallback.
4. **PSP real** cuando se decida monetizar (hoy stub + paywall honesto).
5. Verificaciones manuales permanentes: smoke Groq, visual 320–430, copy real,
   mailbox `hola@revenuescanner.mx`, contraste asistido.
6. Residuales documentados (NO corregir sin orden): terceros desnudos, dominios IDN,
   diminutivos, `dist/*.test.js` en build, `zod` sin uso.

## 7. Cómo retomar
```bash
cd backend && npm test        # 170/170 esperado
cd backend && npm run typecheck && npm run build
cd frontend && npm run typecheck && npm run build
# Backend local: cd backend && npm start  (puerto 3001, usa backend/.env)
# Frontend local: cd frontend && npm run dev   (puerto 5173)
```
Reglas de trabajo establecidas: leer el archivo de prompt indicado, ejecutar cada orden
sin errores, verificar con ejecución real, no inventar resultados, no mostrar secretos,
no commitear/pushear sin orden explícita, cambios solo en archivos autorizados.

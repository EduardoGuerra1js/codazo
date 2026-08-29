# Codazo Backend — contexto (29 ago 2026)

Documento de handoff del rol **Backend** (no IA/Backend). Alcance: cliente OmegaUp, BFF Convex, Postgres en Supabase, auth de alumnos Codazo. **No** incluye RAGFlow, prompts ni candado 1→2→3 (eso es IA).

## Qué es Codazo (recordatorio)

Coach socrático sobre OmegaUp: el alumno envía código, recibe veredicto real del juez, y el Front/IA muestran pista + overlay del libro. El backend **no clona el juez**: login demo → `run/create` → poll hasta `status === ready`.

## Arquitectura

```
Front (Replit, deploy separado)
  → HTTP  https://<deployment>.convex.site   (local: http://127.0.0.1:3211)
       GET  /health
       GET  /problems
       POST /users
       POST /login
       POST /submit
       POST /hints
       GET  /hints?hint_session_id=
       GET  /teacher?teacher_id=
       GET  /teacher/student?teacher_id=&student_id=

Convex actions (BFF)
  → OmegaUp API  (cuenta demo, contest público)
  → Supabase REST (service_role)  Postgres
  → RAGFlow API  (libro + pistas; stack en ai/ragflow, sin modificar)
```

- Convex **local** (sin cuenta): `CONVEX_URL=http://127.0.0.1:3210`, HTTP en `:3211`.
- Datos de producto viven en **Supabase Postgres**, no en tablas Convex (`convex/schema.ts` está vacío).
- El SQLite de `.convex/` es solo el motor interno de Convex local; no se usa como DB de la app.

## Estructura de archivos

```
backend/
  package.json          # convex; scripts: dev, deploy, env:sync
  tsconfig.json
  .env                  # secretos locales (gitignored)
  .env.example
  .env.local            # CONVEX_URL / CONVEX_SITE_URL (lo escribe convex dev)
  supabase/schema.sql   # users, submits, hint_sessions, hint_messages
  convex/
    http.ts             # router HTTP + CORS
    submit.ts           # action submit.run
    problems.ts         # action problems.list
    users.ts            # actions users.create, users.login (role student|teacher)
    teacher.ts          # dashboard del contest + progreso por alumno
    catalog.ts          # espejo de ai/ragflow/omegaup/problems.json
    ragflow.ts          # cliente RAGFlow (chat + retrieval)
    hints.ts            # candado 1→2→3
    omegaup.ts          # login, createRun, poll, listContestProblems
    supabase.ts         # cliente PostgREST
    password.ts         # PBKDF2-SHA256 (Web Crypto)
    schema.ts           # defineSchema({})
    _generated/         # codegen de convex dev
```

## Contrato HTTP (Front)

Base local: `http://127.0.0.1:3211`. CORS abierto (`CLIENT_ORIGIN` o `*`).

### `GET /health`

```json
{ "status": "ok" }
```

### `GET /problems`

Lista problemas del contest OmegaUp (`OMEGAUP_CONTEST_ALIAS`).

```json
[
  {
    "alias": "Matriz-transpuesta-o-no-transpue",
    "title": "Matriz transpuesta o no transpuesta",
    "statement_url": "https://omegaup.com/arena/codazo-demo/#problems/Matriz-transpuesta-o-no-transpue"
  }
]
```

### `POST /users` — registro

Body: `{ "username", "password", "display_name"? }`

- `username`: min 3, `[a-z0-9_-]`, se guarda en minúsculas.
- `password`: min 6; se hashea (PBKDF2), nunca se persiste en claro.
- `display_name` opcional; si falta, usa el username.
- `role` opcional: `student` (default) o `teacher`. El dashboard del profe exige `teacher`.

Respuesta 201 (sin hash):

```json
{ "id": "uuid", "username": "ana", "display_name": "Ana", "role": "student", "created_at": "..." }
```

### `POST /login`

Body: `{ "username", "password" }` → mismo objeto público. 401 si falla.

El Front guarda `id` y lo manda en submit como `user_id`. No hay JWT todavía.

### `POST /submit`

Body: `{ "alias", "language", "source", "user_id"? }`

- `language`: `py3` (también acepta `python` / `py` → `py3`).
- `user_id` opcional (uuid de `/users` o `/login`).

Respuesta (ejemplo real de demo):

```json
{
  "alias": "Matriz-transpuesta-o-no-transpue",
  "verdict": "WA",
  "score": 0,
  "submit_id": "uuid",
  "hint_session_id": "uuid",
  "user_id": "uuid"
}
```

`score` de OmegaUp es **0–1**. Si falla el insert en Postgres, igual se devuelve el veredicto (historial es best-effort).
Si el alias está en el catálogo (`catalog.ts` / `problems.json`), también vienen `topic` y `rag_query`.

### `POST /hints` — pista (candado)

Body: `{ "hint_session_id", "level": 1|2|3, "question"? }`

- Nivel 1: diagnóstico (sin arreglo).
- Nivel 2: guía socrática (sin código). Solo si ya salió el 1.
- Nivel 3: solución del libro. Solo si ya salió el 2.

Respuesta: `{ answer, positions, chunks, unlocked_level, topic, rag_query }`.
`positions` = `[page, left, right, top, bottom]` para el overlay PDF.

### `GET /hints?hint_session_id=`

Historial de `hint_messages` + `unlocked_level`.

### `GET /teacher?teacher_id=` — dashboard del profesor

`teacher_id` = `id` de un usuario con `role: teacher`. 403 si no lo es.

Respuesta:

```json
{
  "contest": { "alias": "codazo-demo", "problem_count": 1 },
  "totals": { "students": 1, "submits": 3, "accepted": 0 },
  "problems": [
    {
      "alias": "Matriz-transpuesta-o-no-transpue",
      "title": "...",
      "topic": "general",
      "attempts": 3,
      "accepted": 0,
      "wrong": 3,
      "students_attempted": 1,
      "students_accepted": 0
    }
  ],
  "students": [
    {
      "id": "uuid",
      "username": "ana",
      "display_name": "Ana",
      "submit_count": 3,
      "accepted_count": 0,
      "max_hint_level": 3,
      "last_submit": { "alias": "...", "verdict": "WA", "score": 0, "created_at": "..." },
      "next_problem": { "alias": "...", "title": "...", "topic": "...", "reason": "recuperar" }
    }
  ]
}
```

`next_problem.reason`: `recuperar` (último envío no fue AC → mismo tema) o `siguiente` (ya hay AC → siguiente del pack).

### `GET /teacher/student?teacher_id=&student_id=`

Detalle de un alumno: mismos campos + lista de submits (sin código) y `hint_sessions`.

## Flujo submit

1. Login OmegaUp (`POST /api/user/login/` → `auth_token`).
2. `POST /api/run/create/` con `problem_alias`, `language`, `source`, `contest_alias` si hay env.
3. Poll `GET /api/run/status/` hasta `status === "ready"` (timeout 30s → `verdict: TLE`). Un run nuevo nace con `JE`; no usar el veredicto hasta `ready`.
4. Insert `submits` + `hint_sessions` (nivel 1) en Supabase.

Auth OmegaUp: cookie `ouat` + query/body `auth_token`. **No** usar `Authorization: token` (eso es API token permanente y provoca `loginRequired`).

Una sesión OmegaUp tumba la del browser: no tener omegaup.com abierto con la misma cuenta demo durante el demo.

## Postgres (Supabase)

Proyecto: **codazo**. Schema: `backend/supabase/schema.sql` (SQL Editor). RLS activo; el BFF usa **service_role** (bypasea RLS).

| Tabla | Uso |
|-------|-----|
| `users` | Alumnos/profes: `username`, `password_hash`, `display_name`, `role` (`student`\|`teacher`) |
| `submits` | Historial: `alias`, `verdict`, `score`, `user_id?` |
| `hint_sessions` | 1 por submit, `unlocked_level` 1–3 |
| `hint_messages` | Chat del candado; **IA escribe aquí** (este BFF aún no expone rutas de mensajes) |

No hay tabla de problemas: los ejercicios son de OmegaUp.

Usuarios creados **antes** de username/password no pueden hacer login (`password_hash = 'invalid'`). Hay que registrar de nuevo.

## Variables de entorno

Se escriben en `backend/.env` y se suben al deployment con:

```bash
cd backend && npm run env:sync
```

(`convex env set --from-file .env --force`). Convex **no** lee el `.env` solo.

| Variable | Uso |
|----------|-----|
| `SUPABASE_URL` | `https://<ref>.supabase.co` **sin** `/rest/v1/` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key (`sb_secret_...`), no publishable/anon |
| `OMEGAUP_BASE_URL` | `https://omegaup.com` |
| `OMEGAUP_USER` | Cuenta demo (usuario `codazo`) |
| `OMEGAUP_PASS` | Password de esa cuenta |
| `OMEGAUP_CONTEST_ALIAS` | `codazo-demo` |
| `CLIENT_ORIGIN` | CORS; `*` en local |
| `RAGFLOW_BASE_URL` | `http://127.0.0.1` (UI/API del compose en `ai/ragflow`) |
| `RAGFLOW_API_KEY` | Bearer de RAGFlow (UI → avatar → API) |
| `RAGFLOW_CHAT_ID` | Assistant con el dataset del libro |
| `RAGFLOW_DATASET_ID` | Dataset `informatics` (retrieval fallback de cajas) |

Connect → Direct (connection string Postgres) **no** se usa; el cliente es HTTP PostgREST.

## Cómo correr

```bash
cd backend
npm install
npx convex dev          # dejar corriendo
# otra terminal:
npm run env:sync
curl http://127.0.0.1:3211/health
```

Para que Replit alcance el BFF hace falta `npx convex login` + deploy a la nube (hoy solo local).

## Verificado end-to-end (29 ago)

- `/health` → `{ status: ok }`
- `/problems` → 1 problema del contest `codazo-demo`: `Matriz-transpuesta-o-no-transpue`
- `/submit` con `print(0)` → **WA**, `score: 0`, filas en `submits` y `hint_sessions`
- `/users` + `/submit` con `user_id` → submit ligado al alumno en Table Editor

Registro/login con password: código listo; hay que re-ejecutar `schema.sql` y registrar un usuario nuevo (`username` + `password`).

## Decisiones

- Front externo (Replit) → HTTP, no SDK Convex compartido.
- Contest **público**; una sola cuenta OmegaUp (crea el contest y la usa el BFF).
- Alias map: catálogo en `catalog.ts` (copia de `ai/ragflow/omegaup/problems.json`). Listar/juzgar siguen en OmegaUp; RAG es el libro.
- `topic` / `rag_query` salen del catálogo (o del alias si no está).
- Un solo call RAGFlow `/chat/completions` con `{verdict, code}` + candado 1→2→3 en este BFF.
- Auth de alumnos es de Codazo, no de OmegaUp.

## Qué falta

- Front Editor: IDE, veredicto, chat, overlay con `positions`.
- Levantar RAGFlow (`ai/ragflow`) + crear chat assistant y pegar `RAGFLOW_*` en `.env`.
- Re-correr `schema.sql` (columnas `source`, `language`, `ragflow_session_id`).
- 4–8 problemas en `codazo-demo` y WA reproducible con overlay.
- Deploy Convex cloud para el Front en Replit.

## Scripts útiles

```bash
# registro
curl -sS -X POST http://127.0.0.1:3211/users \
  -H 'Content-Type: application/json' \
  -d '{"username":"ana","password":"secreto123","display_name":"Ana"}'

# login
curl -sS -X POST http://127.0.0.1:3211/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"ana","password":"secreto123"}'

# submit (pegar user_id del login)
curl -sS -X POST http://127.0.0.1:3211/submit \
  -H 'Content-Type: application/json' \
  -d '{"alias":"Matriz-transpuesta-o-no-transpue","language":"py3","source":"print(0)","user_id":"<uuid>"}'

# pista nivel 1 (después del submit; requiere RAGFlow arriba)
curl -sS -X POST http://127.0.0.1:3211/hints \
  -H 'Content-Type: application/json' \
  -d '{"hint_session_id":"<uuid>","level":1}'

# profesor (después de correr schema.sql)
curl -sS -X POST http://127.0.0.1:3211/users \
  -H 'Content-Type: application/json' \
  -d '{"username":"profe","password":"secreto123","display_name":"Profe","role":"teacher"}'

curl -sS "http://127.0.0.1:3211/teacher?teacher_id=<uuid_profe>"
```

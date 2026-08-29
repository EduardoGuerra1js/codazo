# Codazo Backend — contexto (29 ago 2026)

**Demo (pitch): solo estudiante.** El dashboard de profesor está en el código pero no se usa en escena.

Handoff del rol **Backend**. Alcance: cliente OmegaUp, BFF Convex (HTTP), Postgres en Supabase, auth de alumnos, consumo de RAGFlow y candado 1→2→3, reporte JSON del alumno.

**No** es dueño de: stack Docker en `ai/` (no se modifica), prompts del assistant, Front (Replit). `ai/` es un servidor RAGFlow; el BFF solo lo llama por HTTP.

## Qué es Codazo

Coach socrático sobre OmegaUp: el alumno envía código, recibe veredicto real del juez, y el Front muestra pista + overlay del libro. El backend **no clona el juez**: login demo → `run/create` → poll hasta `status === ready`.

## Arquitectura

```
Front (Replit, deploy separado)
  → HTTP  local: http://127.0.0.1:3211
       GET  /health
       GET  /problems
       POST /users
       POST /login
       POST /submit
       POST /hints                  # body incluye user_id
       GET  /hints?user_id=
       GET  /hints?user_id=&hint_session_id=
       GET  /report?user_id=[&download=1]
       POST /progress
       GET  /progress?user_id=
       (fuera del demo) /teacher …

Convex actions (BFF)
  → OmegaUp API  (cuenta demo, contest público)
  → Supabase REST (service_role)  Postgres
  → RAGFlow API  (libro + pistas; instancia de IA en LAN o compose en ai/ragflow)
```

- Convex **local** (sin cuenta): `CONVEX_URL=http://127.0.0.1:3210`, HTTP en `:3211`.
- Datos de producto viven en **Supabase Postgres**, no en tablas Convex (`convex/schema.ts` está vacío).
- El SQLite de `.convex/` es solo el motor interno de Convex local; no se usa como DB de la app.
- RAGFlow **solo responde**: el BFF hace `POST` y usa el JSON. No hay webhook hacia Convex.

## Estructura de archivos

```
backend/
  package.json          # convex; scripts: dev, deploy, env:sync
  tsconfig.json
  .env                  # secretos locales (gitignored)
  .env.example
  .env.local            # CONVEX_URL / CONVEX_SITE_URL (lo escribe convex dev)
  supabase/schema.sql   # users (+ role), submits, hint_sessions, hint_messages
  convex/
    http.ts             # router HTTP + CORS
    submit.ts           # action submit.run
    problems.ts         # action problems.list
    users.ts            # users.create, users.login (role student|teacher)
    teacher.ts          # dashboard, ficha de alumno, reporte de clase
    levels.ts           # ids 1–3 (Diagnóstico / Guía / Solución) + merge para reportes
    catalog.ts          # espejo de ai/ragflow/omegaup/problems.json + next_problem
    ragflow.ts          # cliente RAGFlow (chat + retrieval)
    hints.ts            # candado 1→2→3
    omegaup.ts          # login, createRun, poll, listContestProblems
    supabase.ts         # cliente PostgREST
    password.ts         # PBKDF2-SHA256 (Web Crypto)
    schema.ts           # defineSchema({})
    _generated/         # codegen de convex dev
```

## Contrato HTTP (Front)

Detalle de rutas, bodies y descargas: **`FRONTEND.md`** (este archivo es el handoff de backend).

Base local: `http://127.0.0.1:3211`. CORS abierto (`CLIENT_ORIGIN` o `*`).
No hay JWT: el Front guarda el `id` del login y lo manda como `user_id` / `teacher_id`.

### `GET /health`

```json
{ "status": "ok" }
```

Si esto da 500 genérico de Convex, el isolate HTTP se murió: Ctrl+C a `npx convex dev` y volver a lanzarlo. No hace falta borrar `.convex/` salvo que el push siga en 500.

### `GET /problems`

Lista el contest/torneo OmegaUp (`OMEGAUP_CONTEST_ALIAS`, ahora `codazo-demo2`). **No** lista “Mis problemas”, solo el pack del concurso. Cada item trae **`statement`** (markdown) y `statement_url`.

Un problema: `GET /problems?alias=`.

```json
[
  {
    "alias": "Matriz-transpuesta-o-no-transpue",
    "title": "Matriz transpuesta o no transpuesta",
    "topic": "general",
    "rag_query": "Matriz transpuesta o no transpue",
    "statement": "# …markdown del enunciado…",
    "statement_images": {},
    "statement_url": "https://omegaup.com/arena/codazo-demo2/#problems/..."
  }
]
```


Si `omegaup.com` está abierto con la cuenta `codazo`, puede salir `loginRequired`.

### `POST /users` — registro

Body: `{ "username", "password", "display_name"?, "role"? }`

- `username`: min 3, `[a-z0-9_-]`, se guarda en minúsculas.
- `password`: min 6; se hashea (PBKDF2), nunca se persiste en claro.
- `display_name` opcional; si falta, usa el username.
- `role` opcional: `student` (default) o `teacher`.

Respuesta 201 (sin hash):

```json
{ "id": "uuid", "username": "ana", "display_name": "Ana", "role": "student", "created_at": "..." }
```

### `POST /login`

Body: `{ "username", "password" }` → mismo objeto público. 401 si falla.

### `POST /submit`

Body: `{ "alias", "language", "source", "user_id" }`

- `language`: `py3` (también `python` / `py` → `py3`).
- `user_id` **obligatorio** (uuid de `/users` o `/login`). Sin él → 400.

Respuesta (demo):

```json
{
  "alias": "Matriz-transpuesta-o-no-transpue",
  "verdict": "WA",
  "score": 0,
  "submit_id": "uuid",
  "hint_session_id": "uuid",
  "user_id": "uuid",
  "topic": "general",
  "rag_query": "Matriz transpuesta o no transpue"
}
```

`score` de OmegaUp es **0–1**. Si falla el insert en Postgres, igual se devuelve el veredicto (historial best-effort).

### `POST /hints` — pista (candado)

Body: `{ "hint_session_id", "user_id", "level": 1|2|3, "question"? }`

El chat es **por alumno**. `user_id` es el `id` del login. Si el `hint_session_id` es de otra persona → 403. No hay un hilo global.

- 1: diagnóstico (sin arreglo).
- 2: guía socrática. Solo si `unlocked_level >= 2`.
- 3: solución del libro. Solo si `unlocked_level >= 3`.

Pedir un nivel por encima del desbloqueado → 400 `Candado: primero completa el nivel N` (rápido; no llama a RAGFlow).
El LLM sí puede tardar 15–60 s: usar `curl -m 180`.

Respuesta: `{ answer, positions, chunks, unlocked_level, topic, rag_query, levels }`.
`positions` = `[page, left, right, top, bottom]` para el overlay.
`levels` = los tres tabs (mismo shape que `GET /hints`) para refrescar la UI sin otro GET.

El BFF manda a RAGFlow `{ question, verdict, code, rag_query, topic, level }`. RAGFlow busca **en el PDF indexado**, no en el enunciado de OmegaUp. Si el libro no cubre el tema, la pista lo dice (el BFF igual está bien conectado).

### `GET /hints?user_id=`

**Siempre con `user_id`.** El historial queda en Postgres: al salir y volver, `GET /hints?user_id=` restaura **su** chat (`sessions[].messages`). `latest_hint_session_id` es el hilo más reciente. Opcional `&alias=` para un problema.

Una sesión: `GET /hints?user_id=<id>&hint_session_id=<id>` — 403 si no es dueño.

Historial + **`levels`** y **`messages`** de **ese** hilo. Cada turno se inserta en `hint_messages` al pedir pista.

El Front pinta **`messages`** para el hilo y **`levels`** para los tabs. Guarda el `hint_session_id` que devolvió **su** `POST /submit`, no un id de demo compartido.

`GET /report?user_id=` descarga el mismo chat (solo el suyo).

### `GET /teacher?teacher_id=` — dashboard

`teacher_id` = `id` de un usuario `role: teacher`. 400 sin id, 403 si no es profe.

```json
{
  "contest": { "alias": "codazo-demo", "problem_count": 1 },
  "totals": { "students": 2, "submits": 3, "accepted": 0 },
  "problems": [
    {
      "alias": "Matriz-transpuesta-o-no-transpue",
      "title": "Matriz transpuesta o no transpuesta",
      "topic": "general",
      "attempts": 3,
      "accepted": 0,
      "wrong": 3,
      "students_attempted": 2,
      "students_accepted": 0
    }
  ],
  "students": [
    {
      "id": "uuid",
      "username": "ana",
      "display_name": "Ana",
      "submit_count": 1,
      "accepted_count": 0,
      "max_hint_level": 3,
      "last_submit": { "alias": "...", "verdict": "WA", "score": 0, "created_at": "..." },
      "next_problem": { "alias": "...", "title": "...", "topic": "...", "reason": "recuperar" }
    }
  ]
}
```

`next_problem.reason`: `recuperar` (último envío no AC → mismo tema) o `siguiente` (ya hay AC → siguiente del pack).

### `GET /teacher/report?teacher_id=` — reporte de niveles (Front)

JSON para gráfica/tabla de clase. Sin textos de pista.

```json
{
  "contest": "codazo-demo",
  "student_count": 2,
  "levels": [
    { "id": 1, "title": "Diagnóstico", "done": 1, "open": 0, "locked": 1, "total": 2 },
    { "id": 2, "title": "Guía", "done": 1, "open": 0, "locked": 1, "total": 2 },
    { "id": 3, "title": "Solución", "done": 1, "open": 0, "locked": 1, "total": 2 }
  ],
  "students": [
    {
      "id": "uuid",
      "username": "ana",
      "display_name": "Ana",
      "levels": [
        { "id": 1, "title": "Diagnóstico", "status": "done", "unlocked": true, "answered": true },
        { "id": 2, "title": "Guía", "status": "done", "unlocked": true, "answered": true },
        { "id": 3, "title": "Solución", "status": "done", "unlocked": true, "answered": true }
      ]
    }
  ]
}
```

`status`: `done` (pidió y hay respuesta), `open` (desbloqueado, aún no pide), `locked` (candado).

| Quién | Ruta | Archivo si `download=1` |
|-------|------|-------------------------|
| Profesor (clase) | `GET /teacher/report?teacher_id=` | `codazo-reporte-clase.json` |
| Estudiante (o ficha de un alumno) | `GET /report?user_id=` | `codazo-reporte-<username>.json` |

`download=1` manda `Content-Disposition: attachment` para que el browser / el botón del Front bajen el archivo. Sin ese flag, el JSON se ve en pantalla (misma forma).

### `GET /report?user_id=` — reporte del alumno (vista estudiante)

Botón Descargar: `GET /report?user_id=<id_del_login>&download=1`.

```json
{
  "user": { "id": "uuid", "username": "ana", "display_name": "Ana", "role": "student" },
  "levels": [
    { "id": 1, "title": "Diagnóstico", "status": "done", "unlocked": true, "answered": true }
  ],
  "sessions": [
    {
      "hint_session_id": "uuid",
      "alias": "Matriz-transpuesta-o-no-transpue",
      "unlocked_level": 3,
      "messages": [
        { "role": "user", "content": "Diagnóstico", "level": 1 },
        { "role": "assistant", "content": "...", "level": 1 }
      ],
      "levels": [{ "id": 1, "status": "done", "messages": [] }]
    }
  ]
}
```

### `GET /teacher/student?teacher_id=&student_id=`

Ficha: mismos campos de alumno + `submits` (sin `source`) + `hint_sessions`.

## Flujo submit

1. Login OmegaUp (`POST /api/user/login/` → `auth_token`).
2. `POST /api/run/create/` con `problem_alias`, `language`, `source`, `contest_alias` si hay env.
3. Poll `GET /api/run/status/` hasta `status === "ready"` (timeout 30s → `verdict: TLE`). Un run nuevo nace con `JE`.
4. Insert `submits` + `hint_sessions` (nivel 1) en Supabase.

Auth OmegaUp: cookie `ouat` + query/body `auth_token`. **No** `Authorization: token` (provoca `loginRequired`).

Una sesión OmegaUp tumba la del browser: no tener omegaup.com abierto con `codazo` durante el demo.

## Flujo pistas

```
POST /submit  → hint_session_id (unlocked_level=1)
POST /hints level=1  → RAGFlow chat → unlocked_level=2
POST /hints level=2  → unlocked_level=3
POST /hints level=3  → se queda en 3 (se puede repetir)
```

## Postgres (Supabase)

Proyecto: **codazo**. Schema: `backend/supabase/schema.sql` (SQL Editor; idempotente). RLS activo; el BFF usa **service_role**.

| Tabla | Uso |
|-------|-----|
| `users` | `username`, `password_hash`, `display_name`, `role` (`student` \| `teacher`) |
| `submits` | `alias`, `verdict`, `score`, `user_id?`, `language`, `source` |
| `hint_sessions` | 1 por submit, `user_id` del alumno, `unlocked_level` 1–3, `ragflow_session_id` (sesión RAGFlow **por hilo**, no global) |
| `hint_messages` | Historial completo del chat (user + assistant por turno, `meta` con overlay/prompt) |
| `progress` | Un renglón por `(user_id, alias)`: `started` / `in_progress` / `solved` |

No hay tabla de problemas: los ejercicios son de OmegaUp.

Usuarios creados **antes** de username/password: `username = legacy_…`, `password_hash = 'invalid'` (no hacen login). Siguen saliendo en el dashboard como alumnos.

## Variables de entorno

Se escriben en `backend/.env` y:

```bash
cd backend && npm run env:sync
```

(`convex env set --from-file .env --force`). Convex **no** lee el `.env` solo. Tras cambiar RAGFlow/Supabase/OmegaUp, hay que sync otra vez con `convex dev` arriba.

| Variable | Uso |
|----------|-----|
| `SUPABASE_URL` | `https://<ref>.supabase.co` **sin** `/rest/v1/` |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key (`sb_secret_...`), no publishable/anon |
| `OMEGAUP_BASE_URL` | `https://omegaup.com` |
| `OMEGAUP_USER` | Cuenta demo `codazo` |
| `OMEGAUP_PASS` | Password (en `.env` entre comillas si tiene `@`) |
| `OMEGAUP_CONTEST_ALIAS` | Contest/torneo a listar (`codazo-demo2`) |
| `CLIENT_ORIGIN` | CORS; `*` en local |
| `RAGFLOW_BASE_URL` | LAN del host de IA (ej. `http://10.0.14.65`) o `http://127.0.0.1` si el compose corre aquí. **No es IP pública de internet.** |
| `RAGFLOW_API_KEY` | Bearer `ragflow-…` (UI → avatar → API). Cuidado `l`/`I` al copiar. |
| `RAGFLOW_CHAT_ID` | Assistant `informatics-coach` |
| `RAGFLOW_DATASET_ID` | Dataset `informatics` (retrieval fallback de cajas) |

Connect → Direct (string Postgres) **no** se usa; el cliente es HTTP PostgREST.

Comprobar RAGFlow desde esta red:

```bash
curl -sS -m 8 http://10.0.14.65/api/v1/system/healthz
```

Esperado: `{ "status": "ok", ... }`. UI en `/` puede abrir y `/api` colgarse si el contenedor de la API está caído.

## Cómo correr

```bash
cd backend
npm install
npx convex dev          # dejar corriendo (HTTP :3211)
# otra terminal:
npm run env:sync
curl http://127.0.0.1:3211/health
```

Replit no alcanza localhost ni la LAN `10.x`: hace falta `npx convex login` + deploy cloud, y RAGFlow accesible desde ese deploy.

## IDs de demo (29 ago, esta máquina)

| Qué | Valor |
|-----|--------|
| Alumna `ana` | `2bc4a7de-2426-4301-933e-67632ce8ea57` |
| Profe `profe` | `786c40b9-b01d-4fea-ae24-7e940f7ebc91` |
| Submit WA | `c039c990-b497-40e0-bf56-9f228a44ff59` |
| Hint session (nivel 3) | `2168bff6-747d-4302-aaec-f8e7a48a715d` |
| RAGFlow chat | `0f94b7c6a3c411f1aebf3f8abd2671db` (`informatics-coach`) |
| RAGFlow dataset | `6b8ec8eea38f11f186326f6535cf00f6` (`informatics` / `informatics_book.pdf`, ~2415 chunks, Tomo I Morales) |

## Verificado end-to-end (29 ago)

- `/health` → `{ status: ok }`
- `/problems` → `Matriz-transpuesta-o-no-transpue`
- `/users` + `/login` (`ana`, `profe`)
- `/submit` `print(0)` → **WA**, `score: 0`, filas en Postgres
- `/hints` 1 → 2 → 3 con RAGFlow; candado al pedir 3 antes del 2
- `/teacher`, `/teacher/student`, `/teacher/report` (clase)
- `/report?user_id=` y `download=1` (JSON del alumno, `codazo-reporte-ana.json`)
- Libro en RAGFlow: Tomo I Morales (~2415 chunks). Hay matrices (escuadras), **no** la palabra «transpuesta»; las pistas viejas de Ana son de antes del PDF grande.

## Decisiones

- Front externo → HTTP, no SDK Convex compartido.
- Contest **público**; una sola cuenta OmegaUp para el BFF. El alumno elige el `alias` de `GET /problems` (lista del contest).
- Catálogo en `catalog.ts` (copia de `problems.json`). Listar/juzgar en OmegaUp; RAG es el libro.
- Un solo call RAGFlow `/chat/completions` + candado en este BFF.
- Auth de alumnos/profes es de Codazo, no de OmegaUp.

## Qué falta (fuera de este BFF o para el pitch)

- Front **estudiante**: elegir problema de `GET /problems`, IDE, veredicto, tabs `levels`, overlay, descargar `/report`.
- Más problemas: agrégalos al contest OmegaUp (`OMEGAUP_CONTEST_ALIAS`); al recargar `/problems` ya salen.
- Dashboard profesor: **no va en el demo**.
- Deploy Convex cloud si el Front no está en esta LAN.

## Scripts útiles

```bash
# alumno
curl -sS -X POST http://127.0.0.1:3211/users \
  -H 'Content-Type: application/json' \
  -d '{"username":"ana","password":"secreto123","display_name":"Ana"}'

curl -sS -X POST http://127.0.0.1:3211/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"ana","password":"secreto123"}'

# submit (pegar user_id)
curl -sS -X POST http://127.0.0.1:3211/submit \
  -H 'Content-Type: application/json' \
  -d '{"alias":"Matriz-transpuesta-o-no-transpue","language":"py3","source":"print(0)","user_id":"<uuid>"}'

# pistas (m 180 en 1/2/3; m 10 basta para probar el candado)
curl -sS -m 180 -X POST http://127.0.0.1:3211/hints \
  -H 'Content-Type: application/json' \
  -d '{"hint_session_id":"<uuid>","user_id":"<uuid_alumno>","level":1}'

curl -sS "http://127.0.0.1:3211/hints?user_id=<uuid_alumno>"
curl -sS "http://127.0.0.1:3211/hints?user_id=<uuid_alumno>&hint_session_id=<uuid>"

# profesor
curl -sS -X POST http://127.0.0.1:3211/users \
  -H 'Content-Type: application/json' \
  -d '{"username":"profe","password":"secreto123","display_name":"Profe","role":"teacher"}'

curl -sS "http://127.0.0.1:3211/teacher?teacher_id=<uuid_profe>"
curl -sS "http://127.0.0.1:3211/teacher/report?teacher_id=<uuid_profe>"
curl -sS "http://127.0.0.1:3211/teacher/report?teacher_id=<uuid_profe>&download=1" -o clase.json
curl -sS "http://127.0.0.1:3211/teacher/student?teacher_id=<uuid_profe>&student_id=<uuid_alumno>"

# reporte alumno (vista estudiante)
curl -sS "http://127.0.0.1:3211/report?user_id=<uuid_alumno>"
curl -sS "http://127.0.0.1:3211/report?user_id=<uuid_alumno>&download=1" -o ana.json
```

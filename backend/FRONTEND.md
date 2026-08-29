# Codazo — rutas HTTP para el Front

**Demo: solo estudiante.** El apartado de profesor existe en el BFF pero **no va en el pitch**.

Base local: `http://127.0.0.1:3211`  
CORS: `*` (o `CLIENT_ORIGIN`). Todas las rutas tienen `OPTIONS`.

No hay JWT. Tras `POST /login` o `POST /users`, guarda `id` y mándalo como `user_id`.

Errores: `{ "error": "mensaje" }` + código HTTP.

`status` de un nivel: `locked` | `open` | `done`.

Los ejercicios **no están en Codazo**: se listan y se juzgan en **OmegaUp** (contest `OMEGAUP_CONTEST_ALIAS`, ahora `codazo-demo2`). El alumno elige un `alias` de `GET /problems` y lo manda en `POST /submit`.

---

## Índice (demo)

| Método | Ruta | Para qué |
|--------|------|----------|
| GET | `/health` | ¿el BFF está vivo? |
| GET | `/problems` | lista + **enunciado** (`statement`) |
| GET | `/problems?alias=` | un problema (mismo shape, array de 1) |
| POST | `/users` | registro alumno (`role` student) |
| POST | `/login` | login |
| POST | `/submit` | enviar código al juez |
| POST | `/hints` | pedir nivel 1, 2 o 3 |
| POST | `/hints/reset` | borrar el hilo y volver a nivel 1 |
| GET | `/hints?user_id=` | **sus** chats (al volver a entrar) |
| GET | `/hints?user_id=&hint_session_id=` | un hilo (403 si no es suyo) |
| GET | `/hints?user_id=&alias=` | chat de un problema |
| GET | `/report?user_id=` | reporte; `download=1` baja el JSON |
| POST | `/progress` | el Front manda progreso (`started` / `in_progress` / `solved`) |
| GET | `/progress?user_id=` | progreso de ese alumno (al volver) |

---

## Flujo demo

```
POST /users  o  POST /login     → guarda id (localStorage)
GET  /hints?user_id=<id>        → restaura **su** chat (sigue ahí si se salió)
GET  /problems                  → elige alias; pinta `statement` (markdown)
POST /submit  { alias, language, source, user_id }
     → también guarda progreso (in_progress o solved)
POST /progress { user_id, alias, status: "started" }   → al abrir el problema
GET  /progress?user_id=<id>           → restaura ticks / resuelto
GET  /hints?user_id=&hint_session_id=
POST /hints  { hint_session_id, user_id, level: 1|2|3 }
POST /hints/reset  { hint_session_id, user_id }  → mensajes vacíos, unlocked_level=1
GET  /report?user_id=&download=1
```

---

## `GET /health`

Comprobar que el BFF está vivo.

```json
{ "status": "ok" }
```

Si da 500 genérico de Convex, hay que relanzar `npx convex dev`.

---

## `GET /problems`

Lista lo que hay en el **contest/torneo de OmegaUp** (`OMEGAUP_CONTEST_ALIAS` = `codazo-demo2`). No es “Mis problemas”: solo lo que está en ese concurso. Pinta `title` y **`statement`** (markdown). Al elegir, usa `alias` en `/submit`.

Un problema: `GET /problems?alias=<alias>`.

```json
[
  {
    "alias": "Matriz-transpuesta-o-no-transpue",
    "title": "Matriz transpuesta o no transpuesta",
    "topic": "general",
    "rag_query": "Matriz transpuesta o no transpue",
    "statement": "# Matriz transpuesta...\n\n## Descripción\n...",
    "statement_images": {},
    "statement_url": "https://omegaup.com/arena/codazo-demo2/#problems/..."
  }
]
```

El Front renderiza `statement` (markdown). `statement_url` es respaldo (arena OmegaUp).

Si `omegaup.com` está abierto con la cuenta `codazo`, puede salir `loginRequired`.

---

## `POST /users`

Registro.

**Body**

```json
{
  "username": "ana",
  "password": "secreto123",
  "display_name": "Ana",
  "role": "student"
}
```

- `username`: min 3, `a-z` `0-9` `_` `-` (se guarda en minúsculas)
- `password`: min 6
- `display_name` opcional
- `role` opcional; en el demo no lo mandes (queda `student`).

**201**

```json
{
  "id": "uuid",
  "username": "ana",
  "display_name": "Ana",
  "role": "student",
  "created_at": "..."
}
```

**400** validación / username ya existe.

---

## `POST /login`

**Body:** `{ "username", "password" }`  
**200:** mismo objeto público que registro.  
**401:** credenciales inválidas.

Guarda `id` y `role` en el cliente.

---

## `POST /submit`

Enviar código al juez (OmegaUp). Puede tardar ~30 s.

**Body**

```json
{
  "alias": "Matriz-transpuesta-o-no-transpue",
  "language": "py3",
  "source": "print(0)\n",
  "user_id": "uuid-del-login"
}
```

- `language`: `py3` (también `python` / `py`)
- `user_id` **obligatorio** (el `id` de `/login`). Sin él no hay historial ni chat propio.

Cada submit crea un `hint_session_id` **nuevo**, de ese alumno. No reutilices el de Ana ni un id fijo en el Front.

**200**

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

`score` es **0–1**. Guarda **ese** `hint_session_id` junto al `user_id` del login para el chat.

**400** falta `user_id` / alias no encontrado. **404** alumno no existe. **502** OmegaUp u otros.

---

## `POST /hints`

Pedir un nivel de pista. Niveles 2 y 3 pueden tardar 15–60 s (LLM).

**Body**

```json
{
  "hint_session_id": "uuid",
  "user_id": "uuid-del-login",
  "level": 1,
  "question": "opcional, texto del alumno"
}
```

`level` solo `1` | `2` | `3`. `user_id` obligatorio: si el hilo es de otro alumno → **403**.

**200:** `answer`, `positions`, `chunks`, `unlocked_level`, `topic`, `rag_query`, **`messages`** (hilo de **ese** alumno), **`levels`** (tabs).

**400** candado (`Candado: primero completa el nivel N`) o sesión no encontrada.

Orden: 1 → 2 → 3. No se puede pedir 3 si `unlocked_level` es 2.

---

## `POST /hints/reset`

Borra los mensajes del hilo, deja `unlocked_level` en 1 y corta la sesión de RAGFlow. El `submit` no cambia.

**Body** `{ "hint_session_id": "uuid", "user_id": "uuid-del-login" }`

**200:** mismo shape que `GET /hints?hint_session_id=` (`levels` abiertos en 1, `messages: []`).

**403** si el hilo no es de ese `user_id`. **404** sesión o alumno no encontrado.

---

## `GET /hints?user_id=`

**Obligatorio `user_id`.** El chat vive en Postgres: al cerrar la pestaña o volver a hacer login, **sigue ahí**. El Front no guarda los mensajes; al entrar otra vez llama esto y pinta `sessions[].messages`.

Un usuario nuevo → `sessions: []`. Nunca ve el hilo de otro alumno.

Opcional: `&alias=` para el chat de un problema. `&hint_session_id=` para un hilo concreto (403 si no es suyo).

Respuesta de listado:

```json
{
  "user_id": "uuid",
  "latest_hint_session_id": "uuid o null",
  "sessions": [
    {
      "hint_session_id": "uuid",
      "submit_id": "uuid",
      "alias": "...",
      "user_id": "uuid",
      "unlocked_level": 3,
      "created_at": "...",
      "messages": [],
      "levels": []
    }
  ]
}
```

`sessions` va de la más reciente a la más vieja. `latest_hint_session_id` es la primera (para reabrir el chat al volver).

Sin `user_id` → 400. Si el `hint_session_id` no es de ese `user_id` → 403.

Cada mensaje: `{ id, role, content, created_at, level, meta }`. `role` es `user` | `assistant`. En `meta` del coach van `positions` y `chunks` (overlay).

Cada item de `levels`:

| Campo | Uso |
|--------|------|
| `id` | 1, 2, 3 |
| `title` | Diagnóstico, Guía, Solución |
| `status` | `locked` / `open` / `done` |
| `unlocked` | se puede pedir |
| `answered` | ya hay respuesta del coach |
| `messages` | `{ id, role, content, created_at, level }` `user` \| `assistant` |

También: `unlocked_level`, `alias`, `user_id`.

---

## `GET /report?user_id=`

Reporte del alumno **con el historial de chat** (para descargar o mostrar). El resumen `levels` de arriba no trae textos; cada `sessions[]` sí: `messages` + `levels[].messages`.

```json
{
  "user": { "id": "uuid", "username": "ana", "display_name": "Ana", "role": "student", "created_at": "..." },
  "levels": [
    { "id": 1, "title": "Diagnóstico", "status": "done", "unlocked": true, "answered": true }
  ],
  "sessions": [
    {
      "hint_session_id": "uuid",
      "submit_id": "uuid",
      "alias": "...",
      "unlocked_level": 3,
      "messages": [
        { "id": "uuid", "level": 1, "role": "user", "content": "Diagnóstico", "meta": {}, "created_at": "..." },
        { "id": "uuid", "level": 1, "role": "assistant", "content": "...pista...", "meta": { "positions": [], "chunks": [] }, "created_at": "..." }
      ],
      "levels": [{ "id": 1, "status": "done", "unlocked": true, "answered": true, "messages": [] }]
    }
  ]
}
```

**Descargar:** `GET /report?user_id=<id>&download=1`  
Archivo: `codazo-reporte-<username>.json` (`Content-Disposition: attachment`).

```html
<a href="http://127.0.0.1:3211/report?user_id=EL_ID&download=1" download>Descargar reporte</a>
```

**400** sin `user_id`. **404** usuario no existe.

---

## `POST /progress`

El Front avisa que hubo progreso. **No baja** de `solved` a `started`.

**Body**

```json
{
  "user_id": "uuid-del-login",
  "alias": "bubble-sort-median",
  "status": "started"
}
```

`status`:

| Valor | Cuándo mandarlo |
|--------|------------------|
| `started` | abrió el problema |
| `in_progress` | escribió / envió y no es AC (también lo hace `POST /submit`) |
| `solved` | resolvió (también lo hace `POST /submit` si el veredicto es `AC`) |

Opcional: `last_verdict`, `score` (0–1), `hint_level` (1–3).

**200:** `{ id, user_id, alias, status, last_verdict, best_score, submit_count, hint_level, updated_at }`

---

## `GET /progress?user_id=`

Al volver a entrar: pinta checks según `status` de cada `alias`.

`GET /progress?user_id=<id>&alias=<alias>` filtra uno.

```json
{
  "user_id": "uuid",
  "progress": [
    {
      "alias": "bubble-sort-median",
      "status": "in_progress",
      "last_verdict": "WA",
      "best_score": 0,
      "submit_count": 1,
      "hint_level": 2,
      "updated_at": "..."
    }
  ]
}
```

---

## Fuera del demo (profesor)

No usar en el pitch. Siguen en el BFF: `GET /teacher`, `GET /teacher/student`, `GET /teacher/report`.

---

## Códigos HTTP (resumen)

| Código | Cuándo |
|--------|--------|
| 200 / 201 | OK / usuario creado |
| 400 | JSON, validación, candado, falta query |
| 401 | login malo |
| 403 | ese chat no es de ese `user_id` |
| 404 | usuario / sesión no encontrado |
| 502 | OmegaUp, Supabase o RAGFlow |

---

## IDs de demo (esta máquina, 29 ago)

| | |
|--|--|
| Ana | `2bc4a7de-2426-4301-933e-67632ce8ea57` |
| Hint session | `2168bff6-747d-4302-aaec-f8e7a48a715d` |

Handoff más largo (env, OmegaUp, RAGFlow): `backend/context.md`.

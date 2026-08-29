# Codazo — rutas HTTP para el Front

Base local: `http://127.0.0.1:3211`  
CORS: `*` (o `CLIENT_ORIGIN`). Todas las rutas de abajo tienen `OPTIONS`.

No hay JWT. Tras login, guarda `id` y mándalo como `user_id` (alumno) o `teacher_id` (profe).

Errores: `{ "error": "mensaje" }` + código HTTP.

`status` de un nivel: `locked` | `open` | `done`.

---

## Índice

| Método | Ruta | Quién |
|--------|------|--------|
| GET | `/health` | todos |
| GET | `/problems` | alumno / editor |
| POST | `/users` | registro |
| POST | `/login` | alumno y profe |
| POST | `/submit` | alumno |
| POST | `/hints` | alumno |
| GET | `/hints?hint_session_id=` | alumno (tabs 1–3) |
| GET | `/hints?user_id=` | alumno (todas sus sesiones) |
| GET | `/report?user_id=` | alumno (reporte; `download=1` baja archivo) |
| GET | `/teacher?teacher_id=` | profe (dashboard) |
| GET | `/teacher/student?teacher_id=&student_id=` | profe (ficha) |
| GET | `/teacher/report?teacher_id=` | profe (reporte de clase; `download=1` baja archivo) |

---

## Flujos

**Alumno**

```
POST /users  o  POST /login     → guarda id
GET  /problems                  → lista del contest
POST /submit                    → verdict + hint_session_id
GET  /hints?hint_session_id=    → pinta levels[] (tabs)
POST /hints  { hint_session_id, level }   → candado 1→2→3
GET  /report?user_id=&download=1         → Descargar JSON
```

**Profesor**

```
POST /users { role: "teacher" }  o  POST /login
GET  /teacher?teacher_id=
GET  /teacher/student?teacher_id=&student_id=
GET  /teacher/report?teacher_id=&download=1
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

Lista problemas del contest OmegaUp.

```json
[
  {
    "alias": "Matriz-transpuesta-o-no-transpue",
    "title": "Matriz transpuesta o no transpuesta",
    "topic": "general",
    "rag_query": "Matriz transpuesta o no transpue",
    "statement_url": "https://omegaup.com/arena/codazo-demo/#problems/Matriz-transpuesta-o-no-transpue"
  }
]
```

El enunciado se abre en `statement_url` (OmegaUp), no está en este API.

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
- `role` opcional: `"student"` (default) o `"teacher"`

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
- `user_id` opcional pero necesario para historial / reporte del alumno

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

`score` es **0–1**. Guarda `hint_session_id` para el chat de pistas.

**400** alias/problema no encontrado. **502** OmegaUp u otros.

---

## `POST /hints`

Pedir un nivel de pista. Niveles 2 y 3 pueden tardar 15–60 s (LLM).

**Body**

```json
{
  "hint_session_id": "uuid",
  "level": 1,
  "question": "opcional, texto del alumno"
}
```

`level` solo `1` | `2` | `3`.

**200:** `answer`, `positions` (`[page, left, right, top, bottom]`), `chunks`, `unlocked_level`, `topic`, `rag_query`, **`levels`** (tabs actualizados).

**400** candado (`Candado: primero completa el nivel N`) o sesión no encontrada.

Orden: 1 → 2 → 3. No se puede pedir 3 si `unlocked_level` es 2.

---

## `GET /hints?hint_session_id=`

Tabs de una sesión. Usa **`levels`**, no el array plano `messages`.

Cada item de `levels`:

| Campo | Uso |
|--------|------|
| `id` | 1, 2, 3 |
| `title` | Diagnóstico, Guía, Solución |
| `status` | `locked` / `open` / `done` |
| `unlocked` | se puede pedir |
| `answered` | ya hay respuesta del coach |
| `messages` | `{ id, role, content, created_at, level }` `user` \| `assistant` |

También: `unlocked_level`, `alias`.

---

## `GET /hints?user_id=`

Todas las sesiones de un alumno: `{ user_id, sessions: [{ hint_session_id, submit_id, alias, unlocked_level, levels }] }`.

---

## `GET /report?user_id=`

Reporte **de esa persona** (vista estudiante). Sin textos del chat.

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
      "levels": [{ "id": 1, "status": "done", "unlocked": true, "answered": true }]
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

## `GET /teacher?teacher_id=`

Dashboard de clase. **403** si ese `id` no tiene `role: teacher`.

```json
{
  "contest": { "alias": "codazo-demo", "problem_count": 1 },
  "totals": { "students": 2, "submits": 3, "accepted": 0 },
  "problems": [
    {
      "alias": "...",
      "title": "...",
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

`next_problem.reason`: `recuperar` (último envío no AC) o `siguiente` (ya hay AC).

---

## `GET /teacher/student?teacher_id=&student_id=`

Ficha: `student` (igual que una fila del dashboard) + `submits` (sin código) + `hint_sessions`.

**403** no es profe. **404** alumno no encontrado.

---

## `GET /teacher/report?teacher_id=`

Reporte **de la clase** (gráfica / tabla). Sin textos de pista.

```json
{
  "contest": "codazo-demo",
  "student_count": 2,
  "levels": [
    { "id": 1, "title": "Diagnóstico", "done": 1, "open": 1, "locked": 0, "total": 2 },
    { "id": 2, "title": "Guía", "done": 1, "open": 0, "locked": 1, "total": 2 },
    { "id": 3, "title": "Solución", "done": 1, "open": 0, "locked": 1, "total": 2 }
  ],
  "students": [
    {
      "id": "uuid",
      "username": "ana",
      "display_name": "Ana",
      "levels": [
        { "id": 1, "title": "Diagnóstico", "status": "done", "unlocked": true, "answered": true }
      ]
    }
  ]
}
```

**Descargar:** `GET /teacher/report?teacher_id=<id>&download=1` → `codazo-reporte-clase.json`.

---

## Códigos HTTP (resumen)

| Código | Cuándo |
|--------|--------|
| 200 / 201 | OK / usuario creado |
| 400 | JSON, validación, candado, falta query |
| 401 | login malo |
| 403 | no es teacher |
| 404 | alumno / usuario no encontrado |
| 502 | OmegaUp, Supabase o RAGFlow |

---

## IDs de demo (esta máquina, 29 ago)

| | |
|--|--|
| Ana | `2bc4a7de-2426-4301-933e-67632ce8ea57` |
| Profe | `786c40b9-b01d-4fea-ae24-7e940f7ebc91` |
| Hint session | `2168bff6-747d-4302-aaec-f8e7a48a715d` |

Handoff más largo (env, OmegaUp, RAGFlow): `backend/context.md`.

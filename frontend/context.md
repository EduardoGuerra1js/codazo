# Codazo Frontend — contexto (29 ago 2026)

Handoff del rol **Front**. Bocetos en Pencil. Aún **no hay app React** en este folder. El BFF ya existe: `backend/context.md`.

Lee esto **antes** de tocar Pencil o de generar código. El wow del demo es The Arena, no el dashboard.

---

## Qué es

Coach socrático sobre OmegaUp. El alumno envía código, recibe veredicto real, y ve pista **sin el arreglo** + **párrafo del libro iluminado**.

No es otro juez. No es LeetCode. No es ChatGPT con Run.

**Regla de oro:** C3 descalifica IA *durante* el concurso. Codazo es práctica previa.

---

## Inventario del repo (qué ya existe)

```
codazo/
  README.md
  docs/codazo_propuesta.pdf          # pitch / propuesta
  frontend/
    DESIGN.MD                        # sistema visual + pantallas
    context.md                       # este archivo
    (no hay package.json, ni src/)
  backend/                           # BFF Convex HTTP — LISTO para cablear
    context.md                       # contrato HTTP completo
    convex/http.ts                   # /health /problems /users /login /submit /hints /teacher
    supabase/schema.sql
  ai/ragflow/                        # POC de ingest + retrieval, NO es la app
    omegaup/problems.json            # catálogo alias → rag_query
```

| Pieza | Estado | Implicación para Front |
|---|---|---|
| `frontend/` código | Vacío. Solo docs. | Bocetos primero; scaffold React después |
| `backend/` Convex | HTTP BFF + OmegaUp + hints + teacher | Front habla HTTP, **no** SDK Convex |
| Auth | `POST /users` + `POST /login` (role `student`\|`teacher`). Sin JWT, se guarda `id` | Mock de roles en bocetos; Clerk **después** si el back lo pide |
| OmegaUp | Cuenta maestra `codazo`, contest `codazo-demo`. El alumno **nunca** entra a OmegaUp | Alias en UI; submit va al BFF |
| RAGFlow | Stack en `ai/ragflow`. Overlay usa `positions: [page, left, right, top, bottom]` | En bocetos: caja hardcoded. En código: overlay con `positions` |
| Catálogo | `sumas`, `palindromo`, grafos, `knapsack` en `problems.json` | Demo visual usa **`sumas`**. El contest live hoy puede ser `Matriz-transpuesta-o-no-transpue` |

**No hay:** Judge0, OAuth OmegaUp, Clerk, tablas Convex (schema vacío), app Replit en este repo.

---

## Pencil (bocetos actuales)

- App: Pencil desktop (pen.dev). MCP `pencil` ya está en `~/.cursor/mcp.json`.
- Archivo: `/home/educs/.pencil/documents/cdb6a533-c901-47ef-8b9c-df3019293e86/pencil-welcome-desktop.pen`
- **Nunca** abras/edites el `.pen` con Read/Grep. Solo MCP: `get_app_state` → `read_skill` → `execute`.
- Variables Tokyo Night ya definidas: `$tn-bg`, `$tn-surface`, `$tn-border`, `$tn-text-primary`, `$tn-text-secondary`, `$tn-primary`, `$tn-cyan`, `$tn-success`, `$tn-danger`, `$tn-warning`, `$tn-terminal-bg`.

### Pantallas (top-level frames)

MVP = flujo **Estudiante** (columna derecha). Profesor es boceto de menor fidelidad ("quemado") pero cubre lo pedido.

| Frame | Nombre | Rol en el demo |
|---|---|---|
| `Tn9sU` | Login | Toggle Estudiante / Profesor. Clerk es nota, no flujo |
| `uyZA2` | Cursos · Profesor | Lista de cursos + botón **Crear curso** |
| `FjOXA` | Crear curso (diálogo) | Nombre, código de acceso, alias OmegaUp |
| `SwD9t` | Teacher Dashboard | Curso abierto: métricas, PDF, alias `c3-practice`, **Agregar estudiantes**, tabla |
| `icoZA` | Ficha del alumno | Ver ficha: historial (filas clicables) + retro 1/2/3 + descargar |
| `JHsPc` | Detalle de envío · Profesor | Clic en una fila de `icoZA`: código enviado + retro general + Descargar detalle |
| `VKedG` | Student Dashboard | **Unirse a un curso** + grid **Mis cursos** → Ver curso |
| `TlbWz` | Course Detail · Estudiante | Documentos visibles + Ejercicios (Pendientes / Entregados) |
| `blO4r` | The Arena · WA | Estado **WA** — beat principal del pitch, incluye Entrada/Salida esperada |
| `SKQN5` | The Arena · AC | Estado **AC** — nivel 3 desbloqueado |
| `WZo7s` | Historial de envíos · Estudiante | Mismo patrón que `icoZA` pero en 1ra persona: código enviado + retro 1/2/3 + Descargar reporte |

Componentes reutilizables propios: Sidebar `JBiDg`, Button/Primary `Fa4Jb`, Button/Outline `c73hw`, Badge `KwQFX`, PDF card `BD1Lx`, Course card `pbqKq`, Exercise Row `eRPDo` (fila de ejercicio con badge de veredicto opcional + acción).

---

## Decisiones de producto (cerradas para el demo)

1. **UI en español.** Veredictos OmegaUp en inglés (`WA`, `AC`, `TLE`).
2. **Desktop-first.** Arena es `1440×900` full-bleed.
3. **Una cuenta OmegaUp maestra.** El profe pega el alias del contest. El alumno no se loguea ahí.
4. **Auth mock** en bocetos (toggle de rol). Clerk solo si el backend lo pide después. Hoy el BFF ya tiene `/users` + `/login`.
5. **Candado visual (demo):**
   - WA / TLE / CE → se muestran nivel 1 (diagnóstico) y 2 (guía). Input **bloqueado**.
   - AC → se desbloquea nivel 3 (método del libro, **nunca dump de código**) y el input.
6. **Candado del BFF** (`POST /hints`): niveles 1→2→3 secuenciales. El Front **además** no pide nivel 3 ni muestra solución hasta `verdict === "AC"`.
7. **Historia de demo en Arena:** problema `sumas`. Código buggy `if x > 0` (ignora negativos) → WA caso oculto 3 → párrafo del libro sobre sumar todos los signos → AC recorre `s += x`.
8. **Descarga PDF** de retro: botón visible; en mock no genera archivo. En código puede ser jsPDF después.
9. **No clonar OmegaUp.** Enunciado corto en Arena (tira). Tests y juez allá.

---

## Flujos UX

```
Login (rol mock)
  ├─ Profesor → Cursos (lista + Crear curso)
  │                 → Gestionar curso → Teacher Dashboard
  │                       tabla → Ver ficha → Ficha del alumno
  │                             historial (clic) → Detalle de envío (código + retro general + descargar)
  └─ Estudiante → Student Dashboard (Unirse a un curso + Mis cursos)
                    → Ver curso → Course Detail Estudiante (Documentos + Ejercicios)
                          Pendiente → Resolver → The Arena (WA)
                                Enviar → AC → The Arena · AC (nivel 3)
                          Entregado → Ver intentos → Historial de envíos
                                (código enviado + retro 1/2/3 + Descargar reporte)
```

### Profesor (boceto quemado, no es el foco del demo)

- Lista sus cursos y puede **Crear curso** (nombre, código de acceso, alias OmegaUp — mock, sin persistencia real).
- Dentro del curso: métricas, sube PDF (visible/oculto), pega alias OmegaUp, **Agregar estudiantes** (mock).
- Tabla: alumno, problema, intentos, AC/WA, **Ver ficha** (no descargar en la fila).
- Ficha: hero + historial a la izquierda (filas clicables, `chevron-right`) + retro del envío a la derecha (1/2/3 + cita del libro). Clic en una fila del historial → **Detalle de envío**: código que mandó el alumno + retroalimentación general condensada + **Descargar detalle**.

### Estudiante (MVP, debe quedar funcional en la demo)

- Dashboard: **Unirse a un curso** (input de código) + grid de cursos inscritos (**Mis cursos**) → **Ver curso**.
- Detalle de curso: documentos visibles del profe (Leer) + Ejercicios divididos en **Pendientes** (botón Resolver) y **Entregados** (badge AC/WA + botón Ver intentos).
- Arena 50/50: código+terminal | PDF+chat. Strip de enunciado con **Entrada/Salida esperada** bajo el header.
- Overlay naranja en el PDF = prueba de que la pista no alucinó.
- Historial de envíos (por ejercicio entregado): código enviado + retro 1/2/3 (nivel 3 con candado si sigue en WA) + **Descargar reporte**.

---

## Contrato BFF (cuando se pase a código)

Base local: `http://127.0.0.1:3211`. CORS abierto. Detalle en `backend/context.md`.

| Método | Ruta | Front lo usa para |
|---|---|---|
| GET | `/health` | ping |
| GET | `/problems` | lista Arena / dashboard |
| POST | `/users` | registro `{ username, password, display_name?, role? }` |
| POST | `/login` | guarda `id` |
| POST | `/submit` | `{ alias, language: "py3", source, user_id? }` → `verdict`, `hint_session_id` |
| POST | `/hints` | `{ hint_session_id, level: 1\|2\|3 }` → `answer`, `positions` |
| GET | `/hints?hint_session_id=` | historial chat |
| GET | `/teacher?teacher_id=` | dashboard profe |
| GET | `/teacher/student?teacher_id=&student_id=` | ficha |

Overlay: `positions[]` = `[page, left, right, top, bottom]`.

---

## Guion demo 3:00 (lo que el boceto debe dejar ver sin narrar)

1. Gancho: OmegaUp dice WA; ChatGPT inventa; Codazo señala el párrafo.
2. Arena: enviar el `if x > 0` → WA.
3. Diagnóstico + guía + **caja en el libro**.
4. Corregir → AC → se abre nivel 3.
5. (Opcional) Ficha de Ana: el profe ve el mismo arco.

---

## Qué no hacer en Pencil

- No redibujar Login/Arena desde cero si el pedido es un ajuste.
- No inventar solución en código en el chat.
- No grises genéricos. Hex Tokyo Night de `DESIGN.MD`.
- No agregar Settings reales, gamification (levels), OAuth OmegaUp, ni Clerk screens.
- No generar código React hasta que el humano pida pasar de boceto a implementación.
- Favorecer `Update`/`Copy` sobre `Insert` de pantallas nuevas.

---

## Prompt maestro (copiar a Sonnet 5)

Pégalo como primer mensaje de un chat nuevo con Sonnet 5. El humano después solo pide cambios de boceto.

```
Eres el diseñador de Codazo en Pencil (pen.dev). NO generes código React. NO rediseñes desde cero. Edita los bocetos existentes vía MCP pencil.

## Arranque (obligatorio, en este orden)
1. Lee frontend/context.md y frontend/DESIGN.MD, backend/context.md y backend/FRONTEND.md (contrato HTTP, no lo implementes).
2. MCP user-pencil: get_app_state.
3. read_skill() y luego read_skill({ path: "execute.md" }).
4. Confirma el .pen: /home/educs/.pencil/documents/cdb6a533-c901-47ef-8b9c-df3019293e86/pencil-welcome-desktop.pen
5. Nunca uses Read/Grep sobre archivos .pen. Solo execute / get_app_state.
6. Espera el pedido del humano. No inventes pantallas extra hasta que las pida.

## Producto
Coach socrático sobre OmegaUp. El wow es WA → diagnóstico + guía + CAJA en el PDF. Nivel 3 (solución del libro, sin código) solo con AC. UI español, Tokyo Night estricto (#1a1b26 #24283b #c0caf5 #565f89 #414868 #bb9af7 #7dcfff #9ece6a #f7768e #e0af68, papel PDF #a9b1d6). MVP = flujo Estudiante; Profesor es boceto de menor fidelidad.

## Frames a respetar
- Tn9sU Login (toggle rol, Clerk es nota)
- uyZA2 Cursos · Profesor (lista + Crear curso) / FjOXA Crear curso (diálogo)
- SwD9t Teacher Dashboard (curso abierto: métricas, PDF Visible, alias, Agregar estudiantes, tabla → Ver ficha)
- icoZA Ficha del alumno (historial clicable + retro 1/2/3 + descargar) / JHsPc Detalle de envío · Profesor
- VKedG Student Dashboard (Unirse a un curso + Mis cursos → Ver curso)
- TlbWz Course Detail · Estudiante (Documentos + Ejercicios Pendientes/Entregados)
- blO4r The Arena WA (sumas, if x>0 ámbar, candado, Entrada/Salida esperada) / SKQN5 The Arena AC (s += x, nivel 3 abierto)
- WZo7s Historial de envíos · Estudiante (código enviado + retro 1/2/3 + Descargar reporte)

## Cómo editar
- Favor Update / Copy. Insert solo si el humano pide una pantalla nueva.
- placeholder:true en frames nuevos hasta terminar; luego false.
- Tras Insert/Copy/Move en el mismo `execute`, un TakeScreenshot puede salir stale (aún no repintado) — si algo no se ve, repite el TakeScreenshot en una llamada `execute` nueva antes de asumir que falló.
- TakeScreenshot del frame tocado al terminar cada pedido.
- Tokens: $tn-bg $tn-surface $tn-border $tn-text-primary $tn-text-secondary $tn-primary $tn-cyan $tn-success $tn-danger $tn-warning $tn-terminal-bg
- No dumps de código real de la app en el chat (el "código enviado" mock dentro de los bocetos sí es parte del diseño). No grises. No Clerk screens. No OAuth OmegaUp.

Cuando el humano pida un cambio, ejecútalo en Pencil y enseña el screenshot. Pregunta solo si el cambio rompe el guion del demo.
```


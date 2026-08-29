# Design System & UI: Codazo

Bocetos en Pencil. Código React todavía no. Contexto de producto y repo: `frontend/context.md`. Contrato BFF: `backend/context.md` y `backend/FRONTEND.md` (rutas HTTP con ejemplos).

## 1. Identidad

**Codazo** — coach socrático para programación competitiva (OmegaUp + libro del curso). No suelta el código. El wow es la **caja en el PDF**.

Desktop-first. UI en **español**. Veredictos (`WA` / `AC` / `TLE`) en inglés.

## 2. Tokyo Night (hex estrictos)

No grises genéricos. Tailwind con valores arbitrarios o tokens `$tn-*` en Pencil.

| Token | Hex | Uso |
|---|---|---|
| App bg | `#1a1b26` | fondo |
| Surface | `#24283b` | paneles, cards, editor |
| Hover | `#414868` / 50% | hover, nav activo |
| Terminal | `#16161e` | veredicto |
| Border | `#414868` | bordes planos |
| Text | `#c0caf5` | primario |
| Muted | `#565f89` | secundario |
| Primary | `#bb9af7` | botones; texto sobre él `#1a1b26` |
| Primary hover | `#9d7cd8` | |
| Cyan | `#7dcfff` | acentos, kickers |
| AC | `#9ece6a` | accepted + glow ligero |
| WA / TLE | `#f7768e` | error |
| Libro / ancla | `#e0af68` | bounding box PDF |
| Papel PDF | `#a9b1d6` | página del libro (contraste) |

- **UI:** plana, bordes sutiles, sin sombras en cards. Glow solo en AC, WA activo y caja del PDF.
- **Iconos:** Lucide.
- **Tipo:** Sora / Inter en UI; JetBrains Mono en editor y terminal.
- **Radius:** 8–12px. Pills 999.

## 3. Reglas para el modelo

- Bocetos: editar frames existentes. No CSS/HTML en Pencil.
- Código (cuando se pida): componentes presentacionales, mock/`useState` primero. HTTP al BFF después (`http://127.0.0.1:3211`). **No** SDK Convex. **No** Clerk en la primera pasada.
- Sin CSS externo: 100% Tailwind + hex de esta tabla.
- Nunca dump de código en el coach. Nivel 3 = método del libro.

## 4. Mapa de pantallas (Pencil)

Archivo: `/home/educs/.pencil/documents/cdb6a533-c901-47ef-8b9c-df3019293e86/pencil-welcome-desktop.pen`

MVP del demo es el flujo **Estudiante** completo. Profesor queda "boceto quemado": cubre lo pedido pero con menos fidelidad/pulido.

```
Login (Tn9sU)
  toggle Estudiante | Profesor → Continuar a la demo
        │
        ├─ Profesor (boceto quemado)
        │     Cursos (uyZA2) — lista + botón Crear curso
        │        → Crear curso (FjOXA) — diálogo centrado (nombre, código, alias)
        │     └─ Gestionar curso → Teacher Dashboard (SwD9t)
        │            breadcrumb · métricas · materiales · Agregar estudiantes · tabla
        │            → Ver ficha → Ficha del alumno (icoZA)
        │                   historial (filas clicables) → Detalle de envío (JHsPc)
        │                        código enviado + retro general + Descargar detalle
        │
        └─ Estudiante (MVP, prioridad)
              Student Dashboard (VKedG) — Unirse a un curso + Mis cursos
              └─ Ver curso → Course Detail Estudiante (TlbWz)
                     Documentos del curso (PDFs visibles)
                     Ejercicios: Pendientes → Resolver → The Arena WA (blO4r) / AC (SKQN5)
                                 Entregados → Ver intentos → Historial de envíos (WZo7s)
                                       código enviado + retro 1/2/3 + Descargar reporte
```

### Login (`Tn9sU`)

Card centrada. Toggle **Estudiante** (activo) / **Profesor**. CTA púrpura. Clerk es una línea muted, no un flujo.

### Cursos · Profesor (`uyZA2`) — nueva

Sidebar: Inicio, Clases (activo), Ajustes. Prof. Silva · Profesora.

Header "Mis cursos" + botón **Crear curso**. Grid de cards por curso: título, alias OmegaUp, `N alumnos · N problemas`, botón **Gestionar curso** → abre `SwD9t`.

### Crear curso (`FjOXA`) — nueva

Diálogo centrado (mismo patrón que Login): Nombre del curso, Código de acceso (autogenerado), Alias de OmegaUp. Botones Cancelar / Crear curso.

### Teacher Dashboard (`SwD9t`) — curso abierto

Breadcrumb `Cursos / ICPC Training 2026` + botón **Agregar estudiantes** (antes era "Nuevo curso", esa acción se movió a `uyZA2`).

1. **Métricas:** 12 alumnos · 4 problemas · 7 AC · 3 WA.
2. **Materiales y juez:** drop PDF + fila `arreglos-recorrido.pdf` con pill **Visible** + alias `c3-practice`. El alumno no entra a OmegaUp.
3. **Tabla:** Alumno, problema `sumas`, intentos, AC/WA, acción **Ver ficha** (no descargar en la fila).

### Ficha del alumno (`icoZA`)

Master-detail. Header: `Clases / ICPC Training 2026 / Ana Silva` + **Descargar retroalimentación**.

- Hero: avatar, métricas Envíos / AC / WA / Pendiente.
- Izq: historial (envío AC seleccionado, borde `#bb9af7`), cada fila con `chevron-right` — clic abre **Detalle de envío**.
- Der: retro del envío — N1 diagnóstico, N2 guía, N3 solución del libro (si AC) + cita en papel `#a9b1d6`.
- WA seleccionado: N3 visualmente candado. Botón **PDF de este intento**.

### Detalle de envío · Profesor (`JHsPc`) — nueva

A la que llega el profe al hacer clic en una fila del historial de la Ficha. Breadcrumb `Clases / ICPC Training 2026 / Ana Silva / Envío N`. Dos columnas:

- **Código enviado**: bloque monoespaciado (`$tn-terminal-bg`), la línea corregida/rota resaltada en color de veredicto.
- **Retroalimentación general**: párrafo condensado (diagnóstico + guía + resultado), sin desglosar los 3 niveles. Botón **Descargar detalle** en el header.

### Student Dashboard (`VKedG`)

Hola, Alex. Header con pill de rango + **Unirse a un curso** (código + botón). Body: "Mis cursos" — grid de cards (progreso, botón **Ver curso** → abre Course Detail). Ya no muestra el material del profe aquí (se movió al detalle de curso).

### Course Detail · Estudiante (`TlbWz`) — nueva

Sidebar: Inicio, Cursos (activo), Ajustes. Breadcrumb `Cursos / ICPC Training 2026` + **Salir del curso**.

1. **Documentos del curso:** PDFs visibles (cards `BD1Lx`, botón **Leer**).
2. **Ejercicios:** filas (`Exercise Row`, componente reutilizable) agrupadas en **Pendientes** (botón **Resolver** → Arena) y **Entregados** (badge AC/WA + botón **Ver intentos** → Historial de envíos).

### The Arena · WA (`blO4r`) — prioridad demo

`h-screen` 50/50.

**Izq:** `←` Sumas · `sumas` · ICPC Training 2026 | pill Python 3 | **Enviar**.  
Strip enunciado: “Lee N y N enteros. Imprime la suma.” + fila **Entrada** `3 / 1 2 3` · **Salida** `6`. Límites 1s · 64 MB.  
Editor: código demo con `if x > 0` en `#e0af68`.  
Terminal `#16161e`: `WA` caso oculto 3.

**Der arriba:** PDF capítulo 4 (papel `#a9b1d6`), bounding box `#e0af68` glow, badge **Del libro**.  
**Der abajo:** Coach. Steps `1 Diagnóstico` `2 Guía` `3 🔒`. Input deshabilitado: “Candado · logra AC…”.

### The Arena · AC (`SKQN5`)

Igual, incluye la misma fila Entrada/Salida. Código `s += x` (sin filtro). Terminal AC verde. Step 3 verde. Input desbloqueado. Burbuja nivel 3 = método del libro, no código.

### Historial de envíos · Estudiante (`WZo7s`) — nueva

Mismo patrón master-detail que la Ficha del alumno, pero en primera persona (Alex ve su propio historial, no el de otro). Header "Mi historial de envíos" + **Descargar todo mi historial**. Hero con sus propias métricas (Envíos/AC/WA/Pendiente). Lista mezcla los ejercicios entregados (`sumas` ×3, `palindromo` ×1). Panel derecho por envío seleccionado:

- **Código enviado** (bloque monoespaciado, línea con bug resaltada).
- Niveles 1/2/3 igual que la Arena — si el ejercicio sigue en WA, N3 se muestra bloqueado (`🔒`, colores neutros) en vez de verde.
- Botón **Descargar reporte** (mapea a `GET /report?user_id=&download=1`).

## 5. Candado 3 niveles

| Nivel | Cuándo | UI | Copy |
|---|---|---|---|
| 1 Diagnóstico | Tras submit no-AC | texto `#f7768e`, barra izq | Qué se rompió (veredicto + caso). **No** cómo arreglarlo |
| 2 Guía | Tras 1 | burbuja surface, kicker `#e0af68` | Pregunta anclada al párrafo iluminado. **Nunca** código |
| 3 Solución | Solo si `verdict === AC` | verde; input unlock | Método del libro + pinpoint. **No** dump |

El BFF desbloquea 1→2→3 en secuencia (`POST /hints`). El Front **no muestra ni pide** nivel 3 hasta AC.

## 6. Historia visual del pitch (`sumas`)

```python
n = int(input())
a = list(map(int, input().split()))
s = 0
for x in a:
    if x > 0:      # bug — ámbar
        s += x
print(s)
```

WA → guía: “si hay negativos, ¿tu acumulador los incluye?” → AC: `s += x` en todos.

## 7. Fuera de alcance (demo)

Clerk real, OAuth OmegaUp, Judge0, generar PDF de verdad (el botón **Descargar** es UI mock), unirse a curso funcional (input sin validar), alta real de estudiantes desde "Agregar estudiantes", Settings, gamification, mobile.

Nota de contrato: `GET /teacher/student` hoy devuelve `submits` **sin código** y no hay endpoint de descarga por-envío individual (solo `GET /report?user_id=` y `GET /teacher/report?teacher_id=` a nivel reporte completo). Los bloques de "código enviado" y "Descargar detalle/reporte" en `icoZA`, `JHsPc` y `WZo7s` son boceto visual — el backend necesita exponer el código y/o un export por envío antes de cablear esas pantallas.

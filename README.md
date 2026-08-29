# Codazo

Coach socrático para programación competitiva — OmegaUp + el libro del curso.

Propuesta final del equipo · The Next Craft 2026 · Track 03 Learning by Shipping · El Salvador · 29 ago 2026

## Qué es

Un entrenador sobre el juez que ya usa la Copa: el alumno envía código a **OmegaUp**, recibe pista socrática *sin* el arreglo, y ve el **párrafo del libro iluminado**.

No es otro juez. No es LeetCode. No es Khan.

## El wow (tiene que verse en el demo)

WA de OmegaUp → pregunta / diagnóstico (sin spoilers) → **caja en el PDF**. El overlay es la prueba de que no alucinó. Sin el PDF, en escena somos "sandbox + GPT". El IDE es el escenario; el juez extra no.

```
IDE chico + alias del contest
  → OmegaUp POST /api/run/create   → WA / TLE / CE / AC
  → mapping[alias].rag_query       → RAGFlow /retrieval → positions
  → chat: diagnóstico → guía → (luego) solución del libro + overlay
```

1. **Diagnóstico** — qué se rompió en el caso / veredicto. No cómo arreglarlo.
2. **Guía** — pregunta socrática desde el chunk del libro. Nunca el código.
3. **Solución explicada** — solo después de 1 y 2. El método del material, con pinpoint.

Siguiente problema = tema que falló (pack del profesor). Recuperar primero, generar después.

## Por qué existe

OmegaUp dice WA y se acaba. Casi no hay coaches ni material de entrenamiento en la región. Khan y Duolingo saturan "educación"; no entrenan la Copa. ChatGPT inventa un algoritmo. Codazo hace de coach con el poco libro que sí hay, en el juez de la Copa, en español.

**Regla de oro:** C3 descalifica IA *durante* el concurso. Codazo es práctica previa.

| | Ellos | Nosotros |
|---|---|---|
| OmegaUp / CF | Califican | Nos conectamos; no los clonamos |
| LeetCode | Entrevistas, inglés | Copa / ICPC, OmegaUp |
| Khan / Duolingo | K-12 / idiomas | No competimos en edtech genérica |
| Sandbox + GPT | Run + chat que suelta el arreglo | OmegaUp + candado + página |

## Estructura del repo

```
ai/        RAGFlow, prompts anclados al chunk, candado 1→2→3
backend/   Cliente OmegaUp (login demo, submit, poll), mapeo alias→query, BFF
frontend/  IDE, veredicto, chat, overlay PDF, dashboard del contest
```

## MVP 12h — sí / no

**Sí:** IDE mínimo (textarea o Monaco) + Python + Enviar. 4–8 aliases públicos en un contest del profesor. Libro en RAGFlow (General, Mistral OCR, `mistral-embed`, cajas). Chat de 3 niveles. Overlay. Front TS (Replit). BFF flaco: OmegaUp + retrieve + LLM.

**No:** Judge0, Langflow, generar problemas con IA, RAG de enunciados, copiar tests/CF, Codestral Embed, voz/Vapi, OAuth OmegaUp (cuenta demo).

`show_diff` a menudo vacío: el diagnóstico usa veredicto + código + libro, no el caso oculto.

## Equipo

| Rol | Hace |
|---|---|
| IA / Backend | RAGFlow, prompts anclados al chunk, calidad de pistas, candado 1→2→3 |
| Backend | Cliente OmegaUp (login demo, submit, poll), mapeo alias→query, BFF |
| Front — Editor | IDE, veredicto, chat, overlay PDF (prioridad de demo) |
| Front — Dashboard | Contest del profe, progreso, pantallas del pitch |

## Guion demo (3:00)

| Tiempo | Beat |
|---|---|
| 0:00–0:12 | Gancho: "OmegaUp te dice WA. ChatGPT inventa. Aquí no hay coaches. Codazo señala el párrafo — sin darte el código." |
| 0:12–0:40 | Submit incorrecto a un alias del pack (OmegaUp de verdad). |
| 0:40–1:25 | Diagnóstico + guía + caja en el libro. Corregir. Enviar otra vez. |
| 1:25–1:50 | AC. Recién ahí nivel 3 / página de la solución. |
| 1:50–3:00 | C3 + práctica (no trampa). No LeetCode, no Khan. |

**Qué ensayar hasta que duela:** el overlay en el mismo beat del WA, cuenta demo OmegaUp lista, un WA reproducible. Si eso falla, no hay producto.

## Preguntas que van a salir

- **¿Por qué C3 y no todo?** El hueco es la Copa. Ampliar = Duolingo.
- **¿No es un ChatGPT con Run?** Mostrar el PDF. Sin caja, sí lo es.
- **¿Copian Codeforces?** No. Aliases públicos, enunciado en OmegaUp, tests allá. RAG = libro nuestro.
- **¿IA en la Copa?** Prohibida. Esto es entrenar antes.

## Stack

```
OmegaUp   enunciado + casos + veredicto (juez, no clonado)
PDF → RAGFlow General (naive)
        ├─ Mistral OCR      texto + bbox por bloque
        ├─ mistral-embed    vectores 1024-d (libro, no Codestral)
        ├─ Neon Postgres    metadatos
        └─ Neon S3          binarios
Front TS (Replit) + BFF flaco (OmegaUp + retrieve + LLM)
```

Decisiones del POC: parser General, `mistral-embed`, juez OmegaUp, no Judge0. No es código de la app; el detalle vive en `~/Brain/codazo/ragflow.md`.

## Fuentes

copa.c3.com.sv · icpccentroamerica.org · omegaup.com · thenextcraft.org

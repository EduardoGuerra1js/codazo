# RAGFlow + Mistral + Neon + OmegaUp

Cómo está armado el **test** de ingest/retrieval (no es código de producto). Codazo no es otro juez.

Este folder fue un **POC**: RAGFlow + Mistral + Neon para ver highlights. **No** es el codebase de la app. Backend, frontend y el stack de IA de producción se arman en el hackathon / otro repo. Lo que queda son las decisiones (parser General, OCR, embed, OmegaUp como juez).

```
OmegaUp ── enunciado, casos, veredicto
RAGFlow ── libro + highlights (coach)

PDF ──► RAGFlow (naive / General)
          │
          ├─ Mistral OCR     → texto + bounding boxes por bloque
          ├─ mistral-embed   → vectores 1024-d
          ├─ Neon Postgres   → datasets, docs, usuarios
          ├─ Neon S3         → binarios del PDF
          └─ Infinity        → índice híbrido (keyword + vector)
```

Auth de la app (proyectos, login) va **fuera** de RAGFlow. Aquí RAGFlow solo ingesta y recupera. El código se envía a OmegaUp.

Producto, concursos y narrativa Codazo: `~/Brain/codazo/ragflow.md`. Este README es solo el **uso de RAGFlow** (endpoints, config, gotchas).

## Qué hace cada pieza

| Pieza | Rol | Dónde |
|---|---|---|
| **RAGFlow v0.27.1** | UI + API + chunking | Docker `ragflow-cpu` |
| **Infinity** | Motor de documentos / vectores | Docker local |
| **Neon Postgres** | Metadatos (no uses el endpoint `-pooler`) | Cloud |
| **Neon Object Storage** | S3-compatible, bucket de archivos | Cloud |
| **Mistral OCR** (`mistral-ocr-latest`) | Layout + texto + cajas | API Mistral |
| **mistral-embed** | Embeddings (prosa del libro; no Codestral) | Misma API key |
| **OmegaUp** | Juez: enunciado, tests, `run/create` | Cloud `omegaup.com` |
| **Anthropic** (`claude-sonnet-4-6`) | Chat model (Q&A / pista socrática) | API Anthropic |

MySQL, MinIO, Judge0, DeepDoc y TEI **no** se usan. Redis sí (cola local). No se copian tests de OmegaUp ni se reescriben enunciados (licencia CF/OmegaUp).

`entrypoint.sh` salta migraciones solo-MySQL cuando `DB_TYPE=postgres`.

## Config

### `.env` (sin secretos)

```bash
DOC_ENGINE=infinity
DB_TYPE=postgres
DEVICE=cpu
METADATA_DB_PROFILE=postgres
COMPOSE_PROFILES=${DOC_ENGINE},${DEVICE},metadata-${METADATA_DB_PROFILE}

# Neon Postgres — conexión DIRECTA (unpooled). RAGFlow ya hace pool.
POSTGRES_HOST=ep-xxxx.us-east-2.aws.neon.tech
POSTGRES_PORT=5432
POSTGRES_DBNAME=neondb
POSTGRES_USER=neondb_owner
POSTGRES_PASSWORD=...

# Neon S3
STORAGE_IMPL=AWS_S3
S3_ENDPOINT_URL=https://xxxx.storage.c-5.us-east-2.aws.neon.tech
S3_ACCESS_KEY=nak_live_...
S3_SECRET_KEY=nsk_live_...
S3_REGION=us-east-2
S3_BUCKET=ragflow

# Mistral (OCR + embeddings)
MISTRAL_OCR_API_KEY=...
MISTRAL_OCR_BASE_URL=https://api.mistral.ai/v1
MISTRAL_OCR_TABLE_FORMAT=html

# Anthropic (chat model)
ANTHROPIC_API_KEY=...

# OmegaUp — cuenta demo. Login por API tumba la sesión del browser.
# OMEGAUP_USERNAME=
# OMEGAUP_PASSWORD=

RAGFLOW_IMAGE=infiniflow/ragflow:v0.27.1
```

### `service_conf.yaml.template`

```yaml
user_default_llm:
  factory: Mistral
  api_key: '${MISTRAL_OCR_API_KEY}'
  base_url: 'https://api.mistral.ai/v1'
  default_models:
    chat_model:
      # 3-part form, no "default" fallback bug — ver Endpoints → gotchas.
      name: 'claude-sonnet-4-6@anthropic-default@Anthropic'
      factory: Anthropic
      api_key: '${ANTHROPIC_API_KEY}'
    embedding_model:
      name: 'mistral-embed'
      factory: Mistral
      api_key: '${MISTRAL_OCR_API_KEY}'
      base_url: 'https://api.mistral.ai/v1'

postgres:
  sslmode: require
  channel_binding: require

s3:
  addressing_style: path
```

En la UI: Model providers → Mistral (embed) + **Mistral OCR** (parser) + **Anthropic** (chat, `claude-sonnet-4-6`; si no aparece en el dropdown, "Add the model" a mano). El instance name no puede ser `default`. Todo esto también es API pura (`PUT /providers` + `POST /providers/.../instances`, Bearer token) — ver [Endpoints](#endpoints-probados-en-esta-instancia).

`user_default_llm.default_models` solo se aplica a tenants **nuevos** (visto en `api/db/init_data.py` y `user_account_service.py` de la imagen v0.27.1) — un tenant que ya existe necesita la instance+modelo registrados (UI o API) y el default del tenant seteado con la forma de 3 partes (ver gotcha abajo).

## Levantar

```bash
docker compose up -d
curl -sS http://127.0.0.1/api/v1/system/healthz
# UI: http://127.0.0.1
```

Servicios esperados: `ragflow-cpu`, `infinity`, `redis`.

## Dataset (lo que funciona para highlights)

No uses **Book**. El chunker Book tira las tags `@@x0 x1 y0 y1##` de Mistral y los `positions` quedan vacíos.

| Setting | Valor | Por qué |
|---|---|---|
| Chunk method | **General** (`naive`) | Conserva las cajas de Mistral |
| PDF parser | **Mistral OCR** | `include_blocks: true` → un box por bloque |
| `chunk_token_num` | **32** | Pega `{` / títulos al párrafo; highlight = 1–2 cajas |
| `delimiter` | `\n` | Parte en bloques OCR |
| Language | **Spanish** | Stemmer para BM25 |
| Embedding | `mistral-embed@Mistral` | 1024-d |
| RAPTOR / GraphRAG / auto-keywords | off | Cuestan LLM y no hacen falta |

`chunk_token_num: 0` es lo que recomienda el parser para “no mergear”, pero la API exige ≥ 1. **32** es el equivalente útil: un párrafo real (>32 tokens) se queda solo; basura corta se pega al siguiente.

Cambio de dimensión de embed (p.ej. de bge-384 a mistral-1024) = **dataset nuevo**. Infinity no migra el schema.

## Subir y parsear

UI: Datasets → `informatics` → upload PDF → Parse.

API:

```bash
# 1) dataset
curl -sS -X POST -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  http://127.0.0.1/api/v1/datasets \
  -d '{
    "name": "informatics",
    "language": "Spanish",
    "embedding_model": "mistral-embed@Mistral",
    "chunk_method": "naive",
    "parser_config": {
      "chunk_token_num": 32,
      "delimiter": "\n",
      "layout_recognize": "mistral-ocr-latest@Mistral OCR",
      "html4excel": false
    }
  }'

# 2) upload
curl -sS -X POST -H "Authorization: Bearer $KEY" \
  -F "file=@capitulo.pdf" \
  "http://127.0.0.1/api/v1/datasets/$DS/documents"

# 3) parse (vuelve a llamar OCR de Mistral)
curl -sS -X POST -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  "http://127.0.0.1/api/v1/datasets/$DS/chunks" \
  -d "{\"document_ids\":[\"$DOC\"]}"
```

Tras el parse, apaga chunks basura si quedaron (`YES`, `{`, números sueltos):

```bash
curl -sS -X PATCH -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  "http://127.0.0.1/api/v1/datasets/$DS/documents/$DOC/chunks/$CHUNK" \
  -d '{"available": false}'
```

## Highlights (como Reducto, barato)

Mistral devuelve un bbox por bloque. RAGFlow lo guarda como `@@page\tx0\tx1\ttop\tbott##` y lo expone en `positions`:

```
[page, left, right, top, bottom]
```

En la UI: abre el PDF → click un chunk → overlay de esas cajas.

En retrieval:

```bash
curl -sS -X POST -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  http://127.0.0.1/api/v1/retrieval \
  -d "{
    \"question\": \"solución del reto\",
    \"dataset_ids\": [\"$DS\"],
    \"highlight\": true
  }"
```

- `positions` = cajas del **chunk entero** (con token 32 ≈ un párrafo).
- `highlight` = markup de keywords en el texto, no el PDF.

No uses Book + parche local de `book.py`. General es el camino oficial.

## Endpoints (probados en esta instancia)

Todo bajo `http://127.0.0.1/api/v1`, header `Authorization: Bearer $KEY` (API key de RAGFlow: UI → avatar → **API**, no es login de usuario).

| Método + ruta | Qué hace | Notas |
|---|---|---|
| `GET /system/healthz` | Salud del stack | `{db,doc_engine,redis,status,storage}` todos `ok` |
| `GET /datasets` | Lista datasets | trae `chunk_count`, `token_num`, `embedding_model` por dataset |
| `POST /datasets` | Crea dataset | ver payload en [Subir y parsear](#subir-y-parsear) |
| `GET /datasets/$DS/documents` | Lista docs de un dataset | `run` (`DONE`/`RUNNING`/`FAIL`) + `progress` |
| `POST /datasets/$DS/documents` | Sube un archivo | `-F "file=@x.pdf"` |
| `POST /datasets/$DS/chunks` | (Re)parsea documentos | `{"document_ids":[...]}`; vuelve a cobrar OCR |
| `GET /datasets/$DS/documents/$DOC/chunks` | Lista chunks ya indexados | `data.total` es la fuente de verdad — si da `0` con el doc en `DONE`, el índice no escribió bien, re-parsear (ver abajo) |
| `PATCH /datasets/$DS/documents/$DOC/chunks/$CHUNK` | Apaga un chunk basura | `{"available": false}` |
| `POST /retrieval` | Búsqueda híbrida (sin LLM) | `{"question","dataset_ids","highlight":true}` → chunks + `positions` para el overlay |
| `GET /chats` | Lista chat assistants | vacío hasta crear uno |
| `POST /chats` | Crea chat assistant | `{"dataset_ids":[...], "name":...}`; usa el `chat_model` default del tenant si no se especifica uno |
| `POST /chats/$CHAT/sessions` | Crea sesión de chat | `{"name":...}` → `session_id` |
| `POST /chat/completions` | Pregunta al assistant (el endpoint real; `/chats/$CHAT/completions` es un alias **deprecado** del mismo) | `{"chat_id","question","session_id","stream":false}` → respuesta citada `[ID:n]` + `reference.chunks` con `positions`. Ver [Prompt dinámico](#prompt-dinámico-para-el-coach) abajo — este es el que usaría el backend |
| `GET /providers` | Lista providers/instancias/modelos del tenant | Bearer-token normal, no requiere sesión (ver gotcha corregida abajo) |
| `PUT /providers` | Registra un factory (ej. `{"provider_name":"Anthropic"}`) | Paso previo a crear una instance |
| `POST /providers/$PROVIDER/instances` | Crea instance + modelo con API key | `{"instance_name","api_key","model_info":[{"model_type":["chat"],"model_name":...}]}` — verifica la key en vivo contra el provider real |

## Conectando OmegaUp (endpoints usados, no RAG'd)

Decisión: **solo el libro va a RAGFlow**. Enunciados, código y veredictos de OmegaUp se leen en vivo desde su API — no se embeben, no se guardan como dataset. Ver discusión completa en `~/Brain/codazo/ragflow.md`.

| OmegaUp | Uso |
|---|---|
| `POST /api/user/login/` | Sesión (`ouat`) — una sola activa a la vez |
| `GET /api/problem/details/?problem_alias=X` | Enunciado (link/crédito, no se copia) |
| `POST /api/run/create/` | Envía código → veredicto (WA/TLE/CE/AC) |

Flujo completo (dos sistemas, sin overlap):

```
problema OmegaUp + código
  → POST /api/run/create          (OmegaUp, en vivo)
  → veredicto
  → problems.json[alias].rag_query + código + veredicto
  → POST /chat/completions         (RAGFlow: retrieval + prompt + Anthropic, un solo call)
  → pista socrática citada + positions para el overlay
```

Un solo call a RAGFlow (no dos) — ver [Prompt dinámico](#prompt-dinámico-para-el-coach).

Historial de intentos/veredictos por alumno: tabla propia en la app (fuera de RAGFlow), no un dataset.

## Prompt dinámico para el coach

`/chat/completions` acepta campos extra en el body más allá de `question`/`session_id`/`chat_id` — todo lo que sobra en `req` se pasa como `**kwargs` a `rag_agent`/`async_chat` (`api/apps/restful_apis/chat_api.py`), y esos kwargs rellenan placeholders `{X}` en `prompt_config.system` vía `.format(**kwargs)` (`dialog_service.py:858`). Así el backend manda contexto dinámico (veredicto, código) en cada llamada sin tocar la config del assistant:

```bash
curl -sS -X POST -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' \
  http://127.0.0.1/api/v1/chat/completions \
  -d '{
    "chat_id": "'"$CHAT"'",
    "session_id": "'"$SESSION"'",
    "question": "¿por qué me sale WA?",
    "stream": false,
    "verdict": "WA",
    "code": "int main() { ... }"
  }'
```

Para que `{verdict}` y `{code}` se rellenen, el `prompt_config.system` del chat assistant (vía `PUT /chats/$CHAT`) debe declararlos en `parameters` y usarlos en el texto — ej.: `"...el veredicto fue {verdict} sobre este código: {code}. No des la solución directa..."`. También se puede mandar `"llm_id"` por request para forzar un modelo sin tocar el default del tenant.

**Gotcha comprobado:** un `docker compose down`/`up` mientras un parse está corriendo puede dejar la metadata en Postgres marcada `DONE` con `chunk_count` correcto, pero el índice de Infinity vacío (`GET .../chunks` → `total: 0`). Se ve solo re-consultando chunks o retrieval; el fix es volver a llamar `POST /datasets/$DS/chunks` con ese `document_id`.

**Gotcha de providers (corregida):** `PUT /providers` / `POST /providers/.../instances` (registrar Anthropic + su API key) **sí funcionan con el Bearer token normal** — lo confirmamos con `curl` directo. La suposición anterior de que necesitaban sesión de browser (`@login_required` = cookie) era incorrecta; ese decorator acepta Bearer también en esta versión. No hace falta la UI para nada de esto.

**Gotcha de Anthropic (`temperature` deprecado):** `claude-sonnet-5` (y en general Opus 4.7+/Sonnet 5, la generación "Claude 5") rechaza cualquier request con `temperature` no-default — `{"type":"invalid_request_error","message":"temperature is deprecated for this model."}`. RAGFlow manda `temperature` fijo en varios puntos (`provider_api_service.py` al verificar, `dialog_service.py` en query refinement, `chat_model.py` en generación) sin forma de omitirlo por config; no hay fix upstream todavía. **Usar `claude-sonnet-4-6`** (generación anterior, mismo catálogo de RAGFlow) — pasa la verificación real contra la API y responde bien. `claude-haiku-4-5-20251001` es el fallback más barato/rápido si Sonnet 4.6 se pone caro.

## Costos (Mistral)

OCR se cobra **por página**, no por chunk. Embed se cobra **por tokens del texto**. 70 vs 6 chunks sale casi igual.

| Meter | Precio (2026) | Este capítulo (6 págs) |
|---|---|---|
| OCR 4.x | ~$4 / 1 000 págs | ~$0.024 / parse |
| mistral-embed | $0.10 / 1M tokens | ~$0.0004 |

Re-parsear = otro cobro de OCR. Reducto parse está ~$0.015/página (más si es complex/agentic).

Infinity y Neon no pasan por Mistral.

## Qué no tocar (por ahora)

- Rerank — otro modelo después.
- TEI local, DeepDoc, MinerU — más lentos o más caros en CPU.
- RAPTOR / GraphRAG — LLM en ingest.
- Endpoint Neon `-pooler`.

## Recambios futuros (no ahora)

| Slot | Hoy | Después |
|---|---|---|
| OCR | `mistral-ocr-latest` | pin OCR 4.1 o self-host |
| Embed | `mistral-embed` | `text-embedding-3-small` solo si Search falla sinónimos (dataset nuevo). No Codestral (eso es código). |
| Juez | OmegaUp | OAuth nativo si OmegaUp lo ofrece; Judge0 solo si la API cae en el ensayo |
| Chat | `claude-sonnet-4-6` (Anthropic) | otro modelo si el costo/latencia no cuadra |
| Rerank | no | local / bge si el retrieval hace ruido |

## Comandos útiles

```bash
docker compose ps
docker compose logs -f ragflow-cpu
curl -sS http://127.0.0.1/api/v1/system/healthz
```

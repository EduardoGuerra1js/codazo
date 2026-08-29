/**
 * Cliente RAGFlow (ingest/retrieval/chat viven en ai/ragflow; aquí solo se consume).
 *
 * Flujo IA: rag_query + código + veredicto + enunciado → PUT prompt del assistant
 * → POST /api/v1/chat/completions (kwargs {statement,verdict,code,level_instruction})
 * → pista + reference.chunks[].positions para el overlay.
 *
 * npx convex env set RAGFLOW_BASE_URL http://127.0.0.1
 * npx convex env set RAGFLOW_API_KEY ragflow-...
 * npx convex env set RAGFLOW_CHAT_ID <uuid del assistant>
 * npx convex env set RAGFLOW_DATASET_ID <uuid del dataset informatics>
 */

import { COACH_SYSTEM, coachPromptConfig } from "./prompts";

export type ChunkPosition = [number, number, number, number, number];

export type RagChunk = {
  id?: string;
  content?: string;
  positions: ChunkPosition[];
};

export type ChatResult = {
  answer: string;
  positions: ChunkPosition[];
  chunks: RagChunk[];
  session_id: string;
};

function baseUrl(): string {
  return (process.env.RAGFLOW_BASE_URL ?? "http://127.0.0.1").replace(/\/$/, "");
}

function apiUrl(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${baseUrl()}/api/v1${p}`;
}

function requireKey(): string {
  const key = process.env.RAGFLOW_API_KEY;
  if (!key) {
    throw new Error(
      "Falta RAGFLOW_API_KEY. API key de RAGFlow (UI → avatar → API), no login de usuario.",
    );
  }
  return key;
}

async function ragFetch(path: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: {
      Authorization: `Bearer ${requireKey()}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const text = await res.text();
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch {
    throw new Error(`RAGFlow no respondió JSON (${res.status})`);
  }
  if (!res.ok) {
    throw new Error(`Error de RAGFlow (HTTP ${res.status})`);
  }
  const rec = data as Record<string, unknown>;
  if (rec.code !== undefined && rec.code !== 0 && rec.code !== 200) {
    throw new Error(`Error de RAGFlow: ${String(rec.message ?? rec.code)}`);
  }
  return data;
}

function asRecord(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

function parseChunks(raw: unknown): RagChunk[] {
  if (!Array.isArray(raw)) return [];
  const out: RagChunk[] = [];
  for (const item of raw) {
    const c = asRecord(item);
    const positions: ChunkPosition[] = [];
    const posRaw = c.positions;
    if (Array.isArray(posRaw)) {
      for (const p of posRaw) {
        if (
          Array.isArray(p) &&
          p.length >= 5 &&
          p.slice(0, 5).every((n) => typeof n === "number")
        ) {
          positions.push(p.slice(0, 5) as ChunkPosition);
        }
      }
    }
    out.push({
      id: typeof c.id === "string" ? c.id : undefined,
      content: typeof c.content === "string" ? c.content : undefined,
      positions,
    });
  }
  return out;
}

function parseChatPayload(data: unknown, fallbackSession: string): ChatResult {
  const root = asRecord(data);
  const inner = asRecord(root.data ?? root);
  const answer =
    (typeof inner.answer === "string" && inner.answer) ||
    (typeof inner.content === "string" && inner.content) ||
    "";
  const reference = asRecord(inner.reference);
  const chunks = parseChunks(reference.chunks ?? inner.chunks);
  const positions = chunks.flatMap((c) => c.positions);
  const session_id =
    (typeof inner.session_id === "string" && inner.session_id) ||
    fallbackSession;
  return { answer, positions, chunks, session_id };
}

/** Fija el system prompt en español del assistant (placeholders {statement} {verdict} …). */
export async function ensureCoachPrompt(): Promise<void> {
  const chatId = process.env.RAGFLOW_CHAT_ID;
  if (!chatId) {
    throw new Error("Falta RAGFLOW_CHAT_ID (assistant creado en RAGFlow).");
  }
  try {
    const data = await ragFetch(`/chats/${encodeURIComponent(chatId)}`);
    const inner = asRecord(asRecord(data).data ?? data);
    const prompt = asRecord(inner.prompt_config ?? inner.prompt);
    if (prompt.system === COACH_SYSTEM && prompt.empty_response === "") return;
  } catch {
    // GET por id no existe en algunas versiones: igual escribimos el prompt.
  }
  const path = `/chats/${encodeURIComponent(chatId)}`;
  const body = JSON.stringify({ prompt_config: coachPromptConfig() });
  try {
    await ragFetch(path, { method: "PUT", body });
  } catch {
    await ragFetch(path, { method: "PATCH", body });
  }
}

export async function createRagflowSession(name: string): Promise<string> {
  const chatId = process.env.RAGFLOW_CHAT_ID;
  if (!chatId) {
    throw new Error("Falta RAGFLOW_CHAT_ID (assistant creado en RAGFlow).");
  }
  const data = await ragFetch(`/chats/${encodeURIComponent(chatId)}/sessions`, {
    method: "POST",
    body: JSON.stringify({ name }),
  });
  const inner = asRecord(asRecord(data).data ?? data);
  const id = inner.id ?? inner.session_id;
  if (typeof id !== "string" || !id) {
    throw new Error("RAGFlow no devolvió session_id");
  }
  return id;
}

export async function chatComplete(args: {
  sessionId: string;
  question: string;
  verdict: string;
  code: string;
  statement: string;
  rag_query: string;
  topic: string;
  level: number;
  level_instruction: string;
}): Promise<ChatResult> {
  const chatId = process.env.RAGFLOW_CHAT_ID;
  if (!chatId) {
    throw new Error("Falta RAGFLOW_CHAT_ID");
  }
  try {
    await ensureCoachPrompt();
  } catch (err) {
    console.error("No se pudo fijar el system prompt del assistant", err);
  }
  const data = await ragFetch("/chat/completions", {
    method: "POST",
    body: JSON.stringify({
      chat_id: chatId,
      session_id: args.sessionId,
      question: args.question,
      stream: false,
      verdict: args.verdict,
      code: args.code,
      statement: args.statement,
      rag_query: args.rag_query,
      topic: args.topic,
      level: args.level,
      level_instruction: args.level_instruction,
    }),
  });
  return parseChatPayload(data, args.sessionId);
}

/** Retrieval híbrido (sin LLM) — overlay si el chat no trae positions. */
export async function retrieve(question: string): Promise<RagChunk[]> {
  const datasetId = process.env.RAGFLOW_DATASET_ID;
  if (!datasetId) return [];
  const data = await ragFetch("/retrieval", {
    method: "POST",
    body: JSON.stringify({
      question,
      dataset_ids: [datasetId],
      highlight: true,
    }),
  });
  const inner = asRecord(asRecord(data).data ?? data);
  return parseChunks(inner.chunks);
}

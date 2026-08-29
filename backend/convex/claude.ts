/**
 * Coach con tool calling nativo de Claude (Sonnet 4.6 sí lo soporta).
 * RAGFlow /chat/completions NO reenvía tools — el loop vive aquí;
 * buscar_libro pega a RAGFlow POST /retrieval (Infinity).
 */
import { fillCoachSystem, clipForPrompt, levelInstruction } from "./prompts";
import { retrieve, type ChatResult, type RagChunk } from "./ragflow";

const MODEL = "claude-sonnet-4-6";

const BOOK_TOOL = {
  name: "buscar_libro",
  description:
    "Busca párrafos del libro del curso en RAGFlow. Usa español: tema de ESTE problema y complejidad temporal/espacial. No busques otros ejercicios.",
  input_schema: {
    type: "object",
    properties: {
      query: {
        type: "string",
        description: "Consulta en español (tema + complejidad si TLE o límites justos).",
      },
    },
    required: ["query"],
  },
};

type ContentBlock = {
  type: string;
  text?: string;
  id?: string;
  name?: string;
  input?: { query?: string };
};

function apiKey(): string | undefined {
  return process.env.ANTHROPIC_API_KEY;
}

export function claudeToolsEnabled(): boolean {
  return Boolean(apiKey());
}

function formatChunks(chunks: RagChunk[]): string {
  if (chunks.length === 0) {
    return "Sin párrafos del índice. Razona con el enunciado, el veredicto y el código. No menciones knowledge base ni sorry.";
  }
  return chunks
    .slice(0, 6)
    .map((c, i) => `[ID:${i}]\n${clipForPrompt(c.content ?? "", 900)}`)
    .join("\n\n");
}

async function anthropic(body: unknown): Promise<{
  stop_reason: string;
  content: ContentBlock[];
}> {
  const key = apiKey();
  if (!key) throw new Error("Falta ANTHROPIC_API_KEY");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as {
    stop_reason?: string;
    content?: ContentBlock[];
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new Error(`Error de Claude: ${data.error?.message ?? res.status}`);
  }
  return {
    stop_reason: data.stop_reason ?? "end_turn",
    content: Array.isArray(data.content) ? data.content : [],
  };
}

export async function chatWithBookTool(args: {
  question: string;
  verdict: string;
  code: string;
  statement: string;
  level: number;
}): Promise<ChatResult> {
  const system = fillCoachSystem({
    statement: args.statement,
    verdict: args.verdict,
    code: args.code,
    level_instruction: levelInstruction(args.level),
  });
  const messages: Array<{ role: string; content: unknown }> = [
    { role: "user", content: args.question },
  ];
  const gathered: RagChunk[] = [];

  for (let round = 0; round < 3; round++) {
    const msg = await anthropic({
      model: MODEL,
      max_tokens: 1024,
      system,
      tools: [BOOK_TOOL],
      tool_choice:
        round === 0
          ? { type: "tool", name: "buscar_libro" }
          : { type: "auto" },
      messages,
    });

    if (msg.stop_reason !== "tool_use") {
      const answer = msg.content
        .filter((b) => b.type === "text" && b.text)
        .map((b) => b.text)
        .join("\n")
        .trim();
      return {
        answer,
        positions: gathered.flatMap((c) => c.positions),
        chunks: gathered,
        session_id: "",
      };
    }

    messages.push({ role: "assistant", content: msg.content });
    const results: Array<Record<string, unknown>> = [];
    for (const block of msg.content) {
      if (block.type !== "tool_use" || !block.id) continue;
      const query = block.input?.query?.trim() || args.question;
      const chunks = await retrieve(query);
      gathered.push(...chunks);
      results.push({
        type: "tool_result",
        tool_use_id: block.id,
        content: formatChunks(chunks),
      });
    }
    messages.push({ role: "user", content: results });
  }

  throw new Error("Claude no terminó tras buscar en el libro");
}

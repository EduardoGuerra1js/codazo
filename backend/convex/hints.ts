import { v } from "convex/values";
import { action } from "./_generated/server";
import { mappingForAlias } from "./catalog";
import { getProblemStatement, loginOmegaUp } from "./omegaup";
import {
  buildCoachQuestion,
  clipForPrompt,
  levelInstruction,
  retrievalQuery,
  scrubCoachAnswer,
} from "./prompts";
import { chatWithBookTool, claudeToolsEnabled } from "./claude";
import {
  chatComplete,
  createRagflowSession,
  retrieve,
  type ChatResult,
  type ChunkPosition,
} from "./ragflow";
import {
  getHintSession,
  getSubmit,
  getUserById,
  insertHintMessage,
  listHintMessages,
  listHintSessionsBySubmitIds,
  listSubmitsByUser,
  resetHintSession,
  setHintSessionRagflowId,
  setUnlockedLevel,
  toPublicUser,
  upsertProgress,
  type HintSessionRow,
  type SubmitRow,
} from "./supabase";
import { LEVEL_META, levelsForFront, mergeLevels } from "./levels";

async function loadStatement(alias: string): Promise<string> {
  try {
    const token = await loginOmegaUp();
    const st = await getProblemStatement(token, alias);
    return st ? clipForPrompt(st.markdown) : "";
  } catch (err) {
    console.error(`No se pudo leer enunciado de ${alias} para el prompt`, err);
    return "";
  }
}

function userVisibleContent(level: number, question?: string): string {
  const typed = question?.trim();
  if (typed) return typed;
  return LEVEL_META.find((m) => m.id === level)?.title ?? `Nivel ${level}`;
}

function sessionChat(
  session: {
    id: string;
    submit_id: string;
    alias: string;
    unlocked_level: number;
    created_at: string;
  },
  messages: Awaited<ReturnType<typeof listHintMessages>>,
  userId: string,
) {
  return {
    hint_session_id: session.id,
    submit_id: session.submit_id,
    alias: session.alias,
    user_id: userId,
    unlocked_level: session.unlocked_level,
    created_at: session.created_at,
    messages,
    levels: levelsForFront(session.unlocked_level, messages),
  };
}

async function ownedSession(
  hint_session_id: string,
  user_id: string,
): Promise<{ session: HintSessionRow; submit: SubmitRow }> {
  const user = await getUserById(user_id);
  if (!user) {
    throw new Error("alumno no encontrado");
  }
  const session = await getHintSession(hint_session_id);
  if (!session) {
    throw new Error("hint_session no encontrada");
  }
  const submit = await getSubmit(session.submit_id);
  if (!submit) {
    throw new Error("submit no encontrado");
  }
  const owner = session.user_id ?? submit.user_id;
  if (!owner || owner !== user_id) {
    throw new Error("esta sesión de chat no es tuya");
  }
  return { session, submit };
}

async function ragflowChat(
  session: HintSessionRow,
  user_id: string,
  question: string,
  submit: SubmitRow,
  mapping: { topic: string; rag_query: string },
  statement: string,
  level: number,
  code: string,
): Promise<ChatResult> {
  let ragflowSessionId = session.ragflow_session_id;
  if (!ragflowSessionId) {
    ragflowSessionId = await createRagflowSession(
      `codazo-${user_id}-${session.id}`,
    );
    await setHintSessionRagflowId(session.id, ragflowSessionId);
  }
  return chatComplete({
    sessionId: ragflowSessionId,
    question,
    verdict: submit.verdict,
    code,
    statement,
    rag_query: mapping.rag_query,
    topic: mapping.topic,
    level,
    level_instruction: levelInstruction(level),
  });
}

export const ask = action({
  args: {
    hint_session_id: v.string(),
    user_id: v.string(),
    level: v.number(),
    question: v.optional(v.string()),
  },
  handler: async (_ctx, { hint_session_id, user_id, level, question }) => {
    if (level !== 1 && level !== 2 && level !== 3) {
      throw new Error("level debe ser 1, 2 o 3");
    }

    const { session, submit } = await ownedSession(hint_session_id, user_id);
    if (level > session.unlocked_level) {
      throw new Error(
        `Candado: primero completa el nivel ${session.unlocked_level}`,
      );
    }

    const mapping = mappingForAlias(submit.alias);
    const statement = await loadStatement(submit.alias);
    const q = buildCoachQuestion({
      level,
      verdict: submit.verdict,
      ragQuery: mapping.rag_query,
      userQuestion: question,
    });

    await insertHintMessage({
      session_id: session.id,
      level,
      role: "user",
      content: userVisibleContent(level, question),
      meta: { prompt: q },
    });

    const code = clipForPrompt(submit.source ?? "", 8000);
    let chat: ChatResult;
    if (claudeToolsEnabled()) {
      try {
        chat = await chatWithBookTool({
          question: q,
          verdict: submit.verdict,
          code,
          statement,
          level,
        });
      } catch (err) {
        console.error("Claude+tools falló, se usa RAGFlow chat", err);
        chat = await ragflowChat(session, user_id, q, submit, mapping, statement, level, code);
      }
    } else {
      chat = await ragflowChat(session, user_id, q, submit, mapping, statement, level, code);
    }

    let positions: ChunkPosition[] = chat.positions;
    if (positions.length === 0) {
      const chunks = await retrieve(
        retrievalQuery(mapping.rag_query, submit.verdict),
      );
      positions = chunks.flatMap((c) => c.positions);
    }

    const answer = scrubCoachAnswer(chat.answer, submit.verdict, level);
    await insertHintMessage({
      session_id: session.id,
      level,
      role: "assistant",
      content: answer,
      meta: { positions, chunks: chat.chunks },
    });

    let unlocked = session.unlocked_level;
    if (level === unlocked && unlocked < 3) {
      unlocked = unlocked + 1;
      await setUnlockedLevel(session.id, unlocked);
    }

    await upsertProgress({
      user_id,
      alias: submit.alias,
      status: "in_progress",
      hint_level: level,
    });

    const messages = await listHintMessages(session.id);
    return {
      hint_session_id: session.id,
      user_id,
      level,
      unlocked_level: unlocked,
      answer,
      positions,
      chunks: chat.chunks,
      topic: mapping.topic,
      rag_query: mapping.rag_query,
      messages,
      levels: levelsForFront(unlocked, messages),
    };
  },
});

export const history = action({
  args: { hint_session_id: v.string(), user_id: v.string() },
  handler: async (_ctx, { hint_session_id, user_id }) => {
    const { session } = await ownedSession(hint_session_id, user_id);
    const messages = await listHintMessages(session.id);
    return sessionChat(session, messages, user_id);
  },
});

export const reset = action({
  args: { hint_session_id: v.string(), user_id: v.string() },
  handler: async (_ctx, { hint_session_id, user_id }) => {
    const { session } = await ownedSession(hint_session_id, user_id);
    await resetHintSession(session.id);
    return sessionChat({ ...session, unlocked_level: 1 }, [], user_id);
  },
});

/** Todas las sesiones de un alumno, con niveles 1–3 para el Front. */
export const listByUser = action({
  args: { user_id: v.string(), alias: v.optional(v.string()) },
  handler: async (_ctx, { user_id, alias }) => {
    const user = await getUserById(user_id);
    if (!user) {
      throw new Error("alumno no encontrado");
    }
    const submits = await listSubmitsByUser(user_id);
    let sessions = await listHintSessionsBySubmitIds(submits.map((s) => s.id));
    if (alias) {
      sessions = sessions.filter((s) => s.alias === alias);
    }
    const out = [];
    for (const session of sessions) {
      const messages = await listHintMessages(session.id);
      out.push(sessionChat(session, messages, user_id));
    }
    return {
      user_id,
      latest_hint_session_id: out[0]?.hint_session_id ?? null,
      sessions: out,
    };
  },
});

/** Reporte descargable del alumno (vista estudiante o ficha del profe). */
export const reportForUser = action({
  args: { user_id: v.string() },
  handler: async (_ctx, { user_id }) => {
    const row = await getUserById(user_id);
    if (!row) {
      throw new Error("alumno no encontrado");
    }
    const submits = await listSubmitsByUser(user_id);
    const sessions = await listHintSessionsBySubmitIds(submits.map((s) => s.id));
    const sessionPayload = [];
    const sessionViews = [];
    for (const session of sessions) {
      const messages = await listHintMessages(session.id);
      sessionPayload.push({
        unlocked_level: session.unlocked_level,
        messages,
      });
      sessionViews.push(sessionChat(session, messages, user_id));
    }
    return {
      user: toPublicUser(row),
      levels: mergeLevels(sessionPayload),
      sessions: sessionViews,
    };
  },
});

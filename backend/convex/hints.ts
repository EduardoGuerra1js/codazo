import { v } from "convex/values";
import { action } from "./_generated/server";
import { mappingForAlias } from "./catalog";
import {
  chatComplete,
  createRagflowSession,
  retrieve,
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
  setHintSessionRagflowId,
  setUnlockedLevel,
  toPublicUser,
} from "./supabase";
import { LEVEL_INTRO, levelsForFront, mergeLevels } from "./levels";

function questionForLevel(
  level: number,
  verdict: string,
  ragQuery: string,
  userQuestion?: string,
): string {
  const intro = LEVEL_INTRO[level] ?? LEVEL_INTRO[1];
  const extra = userQuestion?.trim()
    ? `\nPregunta del alumno: ${userQuestion.trim()}`
    : "";
  return `${intro}\nVeredicto: ${verdict}.\nTema de búsqueda: ${ragQuery}.${extra}`;
}

export const ask = action({
  args: {
    hint_session_id: v.string(),
    level: v.number(),
    question: v.optional(v.string()),
  },
  handler: async (_ctx, { hint_session_id, level, question }) => {
    if (level !== 1 && level !== 2 && level !== 3) {
      throw new Error("level debe ser 1, 2 o 3");
    }

    const session = await getHintSession(hint_session_id);
    if (!session) {
      throw new Error("hint_session no encontrada");
    }
    if (level > session.unlocked_level) {
      throw new Error(
        `Candado: primero completa el nivel ${session.unlocked_level}`,
      );
    }

    const submit = await getSubmit(session.submit_id);
    if (!submit) {
      throw new Error("submit no encontrado");
    }

    const mapping = mappingForAlias(submit.alias);
    const q = questionForLevel(level, submit.verdict, mapping.rag_query, question);

    await insertHintMessage({
      session_id: session.id,
      level,
      role: "user",
      content: question?.trim() || q,
    });

    let ragflowSessionId = session.ragflow_session_id;
    if (!ragflowSessionId) {
      ragflowSessionId = await createRagflowSession(`codazo-${session.id}`);
      await setHintSessionRagflowId(session.id, ragflowSessionId);
    }

    const chat = await chatComplete({
      sessionId: ragflowSessionId,
      question: q,
      verdict: submit.verdict,
      code: submit.source ?? "",
      rag_query: mapping.rag_query,
      topic: mapping.topic,
      level,
    });

    let positions: ChunkPosition[] = chat.positions;
    if (positions.length === 0) {
      const chunks = await retrieve(mapping.rag_query);
      positions = chunks.flatMap((c) => c.positions);
    }

    await insertHintMessage({
      session_id: session.id,
      level,
      role: "assistant",
      content: chat.answer,
    });

    let unlocked = session.unlocked_level;
    if (level === unlocked && unlocked < 3) {
      unlocked = unlocked + 1;
      await setUnlockedLevel(session.id, unlocked);
    }

    const messages = await listHintMessages(session.id);
    return {
      hint_session_id: session.id,
      level,
      unlocked_level: unlocked,
      answer: chat.answer,
      positions,
      chunks: chat.chunks,
      topic: mapping.topic,
      rag_query: mapping.rag_query,
      levels: levelsForFront(unlocked, messages),
    };
  },
});

export const history = action({
  args: { hint_session_id: v.string() },
  handler: async (_ctx, { hint_session_id }) => {
    const session = await getHintSession(hint_session_id);
    if (!session) {
      throw new Error("hint_session no encontrada");
    }
    const messages = await listHintMessages(session.id);
    return {
      hint_session_id: session.id,
      alias: session.alias,
      unlocked_level: session.unlocked_level,
      messages,
      levels: levelsForFront(session.unlocked_level, messages),
    };
  },
});

/** Todas las sesiones de un alumno, con niveles 1–3 para el Front. */
export const listByUser = action({
  args: { user_id: v.string() },
  handler: async (_ctx, { user_id }) => {
    const submits = await listSubmitsByUser(user_id);
    const sessions = await listHintSessionsBySubmitIds(submits.map((s) => s.id));
    const out = [];
    for (const session of sessions) {
      const messages = await listHintMessages(session.id);
      out.push({
        hint_session_id: session.id,
        submit_id: session.submit_id,
        alias: session.alias,
        unlocked_level: session.unlocked_level,
        levels: levelsForFront(session.unlocked_level, messages),
      });
    }
    return { user_id, sessions: out };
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
      const compact = levelsForFront(
        session.unlocked_level,
        messages,
        false,
      );
      sessionPayload.push({
        unlocked_level: session.unlocked_level,
        messages,
      });
      sessionViews.push({
        hint_session_id: session.id,
        submit_id: session.submit_id,
        alias: session.alias,
        unlocked_level: session.unlocked_level,
        levels: compact,
      });
    }
    return {
      user: toPublicUser(row),
      levels: mergeLevels(sessionPayload),
      sessions: sessionViews,
    };
  },
});

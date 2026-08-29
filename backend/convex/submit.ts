import { v } from "convex/values";
import { action } from "./_generated/server";
import { mappingForAlias } from "./catalog";
import { createRun, loginOmegaUp, pollVerdict } from "./omegaup";
import { ensureHintSession, getUserById, saveSubmit, upsertProgress } from "./supabase";

export const run = action({
  args: {
    alias: v.string(),
    language: v.string(),
    source: v.string(),
    user_id: v.string(),
  },
  handler: async (_ctx, { alias, language, source, user_id }) => {
    if (!source.trim()) {
      throw new Error("source vacío");
    }
    if (!user_id) {
      throw new Error("Se requiere user_id (id del login)");
    }
    const owner = await getUserById(user_id);
    if (!owner) {
      throw new Error("alumno no encontrado");
    }

    const token = await loginOmegaUp();
    const guid = await createRun(token, alias, language, source);
    const { verdict, score } = await pollVerdict(token, guid);

    let submit_id: string | undefined;
    let hint_session_id: string | undefined;
    try {
      const submit = await saveSubmit({
        alias,
        verdict,
        score,
        user_id,
        language,
        source,
      });
      submit_id = submit.id;
      const session = await ensureHintSession(submit.id, alias, user_id);
      hint_session_id = session.id;
      const ac = verdict === "AC";
      await upsertProgress({
        user_id,
        alias,
        status: ac ? "solved" : "in_progress",
        last_verdict: verdict,
        score,
        inc_submit: true,
      });
    } catch (err) {
      console.error("No se pudo guardar submit/sesión en Postgres", err);
    }

    const mapping = mappingForAlias(alias);
    return {
      alias,
      verdict,
      score,
      submit_id,
      hint_session_id,
      user_id,
      topic: mapping.topic,
      rag_query: mapping.rag_query,
    };
  },
});

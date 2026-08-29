import { v } from "convex/values";
import { action } from "./_generated/server";
import {
  getUserById,
  listProgressByUser,
  upsertProgress,
  type ProgressStatus,
} from "./supabase";

const STATUSES = new Set<ProgressStatus>([
  "started",
  "in_progress",
  "solved",
]);

export const record = action({
  args: {
    user_id: v.string(),
    alias: v.string(),
    status: v.string(),
    last_verdict: v.optional(v.string()),
    score: v.optional(v.number()),
    hint_level: v.optional(v.number()),
  },
  handler: async (_ctx, args) => {
    if (!STATUSES.has(args.status as ProgressStatus)) {
      throw new Error("status debe ser started, in_progress o solved");
    }
    const user = await getUserById(args.user_id);
    if (!user) {
      throw new Error("alumno no encontrado");
    }
    const alias = args.alias.trim();
    if (!alias) {
      throw new Error("alias vacío");
    }
    const row = await upsertProgress({
      user_id: args.user_id,
      alias,
      status: args.status as ProgressStatus,
      last_verdict: args.last_verdict,
      score: args.score,
      hint_level: args.hint_level,
    });
    return row;
  },
});

export const list = action({
  args: { user_id: v.string(), alias: v.optional(v.string()) },
  handler: async (_ctx, { user_id, alias }) => {
    const user = await getUserById(user_id);
    if (!user) {
      throw new Error("alumno no encontrado");
    }
    let progress = await listProgressByUser(user_id);
    if (alias) {
      progress = progress.filter((p) => p.alias === alias);
    }
    return { user_id, progress };
  },
});

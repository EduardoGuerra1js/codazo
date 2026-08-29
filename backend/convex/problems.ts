import { v } from "convex/values";
import { action } from "./_generated/server";
import { mappingForAlias } from "./catalog";
import {
  getProblemMeta,
  getProblemStatement,
  listContestProblems,
  loginOmegaUp,
} from "./omegaup";

export const list = action({
  args: { alias: v.optional(v.string()) },
  handler: async (_ctx, { alias }) => {
    const token = await loginOmegaUp();
    const contest = process.env.OMEGAUP_CONTEST_ALIAS ?? "";
    let problems = await listContestProblems(token);
    if (alias) {
      problems = problems.filter((p) => p.alias === alias);
      if (problems.length === 0) {
        throw new Error("problema no encontrado");
      }
    }

    return Promise.all(
      problems.map(async ({ alias: problemAlias, title }) => {
        const mapping = mappingForAlias(problemAlias);
        let statement = "";
        let statement_images: Record<string, string> = {};
        try {
          const st = await getProblemStatement(token, problemAlias);
          if (st) {
            statement = st.markdown;
            statement_images = st.images;
          }
        } catch (err) {
          console.error(`No se pudo leer enunciado de ${problemAlias}`, err);
        }

        // El Front necesita los lenguajes permitidos: mandar uno no válido es un 502.
        let languages: string[] = [];
        let time_limit: string | undefined;
        let memory_limit: number | undefined;
        try {
          const meta = await getProblemMeta(token, problemAlias);
          languages = meta.languages;
          time_limit = meta.time_limit;
          memory_limit = meta.memory_limit;
        } catch (err) {
          console.error(`No se pudieron leer lenguajes de ${problemAlias}`, err);
        }

        return {
          alias: problemAlias,
          title,
          topic: mapping.topic,
          rag_query: mapping.rag_query,
          statement,
          statement_images,
          languages,
          time_limit,
          memory_limit,
          statement_url: contest
            ? `https://omegaup.com/arena/${contest}/#problems/${problemAlias}`
            : `https://omegaup.com/arena/problem/${problemAlias}/`,
        };
      }),
    );
  },
});

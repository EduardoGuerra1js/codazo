import { action } from "./_generated/server";
import { mappingForAlias } from "./catalog";
import { listContestProblems, loginOmegaUp } from "./omegaup";

export const list = action({
  args: {},
  handler: async () => {
    const token = await loginOmegaUp();
    const contest = process.env.OMEGAUP_CONTEST_ALIAS ?? "";
    const problems = await listContestProblems(token);
    return problems.map(({ alias, title }) => {
      const mapping = mappingForAlias(alias);
      return {
        alias,
        title,
        topic: mapping.topic,
        rag_query: mapping.rag_query,
        statement_url: contest
          ? `https://omegaup.com/arena/${contest}/#problems/${alias}`
          : `https://omegaup.com/arena/problem/${alias}/`,
      };
    });
  },
});

/**
 * Catálogo alias → topic / rag_query (espejo de ai/ragflow/omegaup/problems.json).
 * RAG es el libro, no este archivo. No se ingieren enunciados.
 */
export type CatalogProblem = {
  alias: string;
  title: string;
  topic: string;
  rag_query: string;
  url: string;
};

export const CATALOG_PROBLEMS: CatalogProblem[] = [
  {
    alias: "sumas",
    title: "Sumas",
    topic: "arreglos",
    rag_query: "arreglos suma acumulada recorrido lineal",
    url: "https://omegaup.com/arena/problem/sumas/",
  },
  {
    alias: "palindromo",
    title: "Palíndromo",
    topic: "strings",
    rag_query: "cadenas palíndromo dos punteros caracteres",
    url: "https://omegaup.com/arena/problem/palindromo/",
  },
  {
    alias: "El-Mural-de-Firmas-VectoresArreg",
    title: "El Mural de Firmas (Vectores/Arreglos)",
    topic: "arreglos",
    rag_query: "arreglos vectores índice acceso",
    url: "https://omegaup.com/arena/problem/El-Mural-de-Firmas-VectoresArreg/",
  },
  {
    alias: "El-ABC-de-los-grafos",
    title: "El ABC de los grafos",
    topic: "grafos",
    rag_query: "grafos BFS DFS recorrido cola visitados",
    url: "https://omegaup.com/arena/problem/El-ABC-de-los-grafos/",
  },
  {
    alias: "pes-2023-caminos-en-grafos",
    title: "Caminos en grafos",
    topic: "grafos",
    rag_query: "caminos en grafos BFS distancia aristas",
    url: "https://omegaup.com/arena/problem/pes-2023-caminos-en-grafos/",
  },
  {
    alias: "knapsack",
    title: "Knapsack",
    topic: "dp",
    rag_query: "programación dinámica mochila subestructura óptima memoización",
    url: "https://omegaup.com/arena/problem/knapsack/",
  },
];

export function getCatalogEntry(alias: string): CatalogProblem | undefined {
  return CATALOG_PROBLEMS.find((p) => p.alias === alias);
}

export function mappingForAlias(alias: string): { topic: string; rag_query: string } {
  const hit = getCatalogEntry(alias);
  if (hit) {
    return { topic: hit.topic, rag_query: hit.rag_query };
  }
  return {
    topic: "general",
    rag_query: alias.replace(/-/g, " "),
  };
}

export type NextProblem = {
  alias: string;
  title: string;
  topic: string;
  reason: "recuperar" | "siguiente";
};

/** Pack del profe: recuperar el tema que falló; si ya hay AC, el siguiente no resuelto. */
export function recommendNextProblem(args: {
  pack: Array<{ alias: string; title: string }>;
  submitsNewestFirst: Array<{ alias: string; verdict: string }>;
}): NextProblem | null {
  const accepted = new Set(
    args.submitsNewestFirst.filter((s) => s.verdict === "AC").map((s) => s.alias),
  );
  const remaining = args.pack.filter((p) => !accepted.has(p.alias));
  if (remaining.length === 0) {
    return null;
  }

  const latest = args.submitsNewestFirst[0];
  if (latest && latest.verdict !== "AC") {
    const topic = mappingForAlias(latest.alias).topic;
    const sameTopic = remaining.find(
      (p) => mappingForAlias(p.alias).topic === topic,
    );
    const pick = sameTopic ?? remaining[0];
    return {
      alias: pick.alias,
      title: pick.title,
      topic: mappingForAlias(pick.alias).topic,
      reason: "recuperar",
    };
  }

  const pick = remaining[0];
  return {
    alias: pick.alias,
    title: pick.title,
    topic: mappingForAlias(pick.alias).topic,
    reason: "siguiente",
  };
}

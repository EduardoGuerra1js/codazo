/**
 * Cliente OmegaUp para Convex actions.
 *
 * Env vars (CLI, no .env local):
 *   npx convex env set OMEGAUP_BASE_URL https://omegaup.com
 *   npx convex env set OMEGAUP_USER cuenta_demo
 *   npx convex env set OMEGAUP_PASS password_demo
 *   npx convex env set OMEGAUP_CONTEST_ALIAS alias_opcional
 *
 * Auth: POST /api/user/login/ → auth_token.
 * Luego cookie `ouat` + param `auth_token` (NO uses Authorization: token —
 * eso es para API tokens permanentes y rompe la sesión de login).
 * Una sesión tumba la del browser; no abrir omegaup.com con la misma cuenta.
 */

export type PollResult = {
  verdict: string;
  score: number;
  guid: string;
  status: string;
};

const LANGUAGE_ALIASES: Record<string, string> = {
  python: "py3",
  python3: "py3",
  py: "py3",
  py3: "py3",
};

function baseUrl(): string {
  const url = process.env.OMEGAUP_BASE_URL ?? "https://omegaup.com";
  return url.replace(/\/$/, "");
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta env var ${name}. Configúrala con: npx convex env set ${name} <valor>`);
  }
  return value;
}

function apiUrl(path: string): string {
  return `${baseUrl()}/api${path.startsWith("/") ? path : `/${path}`}`;
}

/** Cookie de sesión (ouat). No mandar Authorization: token — es otro mecanismo. */
function authHeaders(token: string): HeadersInit {
  return {
    Cookie: `ouat=${token}`,
  };
}

type OmegaUpJson = Record<string, unknown>;

async function readJson(res: Response): Promise<OmegaUpJson> {
  const text = await res.text();
  let data: OmegaUpJson;
  try {
    data = JSON.parse(text) as OmegaUpJson;
  } catch {
    throw new Error(`OmegaUp respondió no-JSON (${res.status}): ${text.slice(0, 200)}`);
  }
  if (data.status === "error" || (!res.ok && data.error)) {
    const message =
      typeof data.errorname === "string"
        ? `${data.errorname}: ${data.error ?? res.status}`
        : String(data.error ?? `HTTP ${res.status}`);
    throw new Error(`OmegaUp: ${message}`);
  }
  if (!res.ok) {
    throw new Error(`OmegaUp HTTP ${res.status}: ${text.slice(0, 200)}`);
  }
  return data;
}

export function normalizeLanguage(language: string): string {
  return LANGUAGE_ALIASES[language.toLowerCase()] ?? language;
}

export async function loginOmegaUp(): Promise<string> {
  const res = await fetch(apiUrl("/user/login/"), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      usernameOrEmail: requireEnv("OMEGAUP_USER"),
      password: requireEnv("OMEGAUP_PASS"),
    }),
  });
  const data = await readJson(res);
  const token = data.auth_token;
  if (typeof token !== "string" || token.length === 0) {
    throw new Error("OmegaUp login no devolvió auth_token");
  }
  return token;
}

export async function createRun(
  token: string,
  alias: string,
  language: string,
  source: string,
): Promise<string> {
  const body = new URLSearchParams({
    auth_token: token,
    problem_alias: alias,
    language: normalizeLanguage(language),
    source,
  });
  const contest = process.env.OMEGAUP_CONTEST_ALIAS;
  if (contest) {
    body.set("contest_alias", contest);
  }

  const res = await fetch(apiUrl("/run/create/"), {
    method: "POST",
    headers: {
      ...authHeaders(token),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data = await readJson(res);
  const guid = data.guid;
  if (typeof guid !== "string" || guid.length === 0) {
    throw new Error("OmegaUp /run/create no devolvió guid");
  }
  return guid;
}

async function getRunStatus(token: string, guid: string): Promise<OmegaUpJson> {
  const url = new URL(apiUrl("/run/status/"));
  url.searchParams.set("run_alias", guid);
  url.searchParams.set("auth_token", token);

  const res = await fetch(url.toString(), {
    headers: authHeaders(token),
  });
  return readJson(res);
}

function isJudged(status: unknown): boolean {
  return status === "ready";
}

export async function pollVerdict(
  token: string,
  guid: string,
  timeoutMs = 30_000,
): Promise<PollResult> {
  const start = Date.now();
  let last: OmegaUpJson = {};

  while (Date.now() - start < timeoutMs) {
    last = await getRunStatus(token, guid);
    const status = last.status;
    const verdict = last.verdict ?? last.veredict;
    // Un run nuevo nace con verdict JE; solo "ready" significa que el juez terminó.
    if (isJudged(status) && typeof verdict === "string") {
      return {
        guid,
        status: typeof status === "string" ? status : "ready",
        verdict,
        score: typeof last.score === "number" ? last.score : 0,
      };
    }
    await sleep(1000);
  }

  return { guid, status: "timeout", verdict: "TLE", score: 0 };
}

export type OmegaUpProblem = {
  alias: string;
  title: string;
};

export type ProblemStatement = {
  language: string;
  markdown: string;
  images: Record<string, string>;
};

/** Cada problema define qué lenguajes acepta y sus límites reales. */
export type ProblemMeta = {
  languages: string[];
  time_limit?: string;
  memory_limit?: number;
};

function asRecord(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === "object" ? (v as Record<string, unknown>) : {};
}

function parseStatement(raw: unknown): ProblemStatement {
  const st = asRecord(raw);
  const images: Record<string, string> = {};
  const imgRaw = st.images;
  if (imgRaw && typeof imgRaw === "object" && !Array.isArray(imgRaw)) {
    for (const [k, val] of Object.entries(imgRaw as Record<string, unknown>)) {
      if (typeof val === "string" && val) images[k] = val;
    }
  }
  let markdown = typeof st.markdown === "string" ? st.markdown : "";
  for (const [name, href] of Object.entries(images)) {
    markdown = markdown.split(name).join(href);
  }
  return {
    language: typeof st.language === "string" ? st.language : "es",
    markdown,
    images,
  };
}

/** Enunciado (markdown). `inContest` manda contest_alias (problemas del concurso). */
export async function getProblemStatement(
  token: string,
  alias: string,
  inContest = true,
): Promise<ProblemStatement | null> {
  const contest = process.env.OMEGAUP_CONTEST_ALIAS ?? "";
  const url = new URL(apiUrl("/problem/details/"));
  url.searchParams.set("problem_alias", alias);
  url.searchParams.set("auth_token", token);
  url.searchParams.set("lang", "es");
  if (inContest && contest) {
    url.searchParams.set("contest_alias", contest);
  }

  const res = await fetch(url.toString(), { headers: authHeaders(token) });
  const data = await readJson(res);
  const statement = parseStatement(data.statement);
  if (!statement.markdown.trim()) {
    return null;
  }
  return statement;
}

/**
 * Lenguajes y límites del problema. Va sin contest_alias porque la vista de
 * concurso no incluye `languages`. Si el único lenguaje es "cat", el problema
 * se responde con la salida literal en vez de con código.
 */
export async function getProblemMeta(
  token: string,
  alias: string,
): Promise<ProblemMeta> {
  const url = new URL(apiUrl("/problem/details/"));
  url.searchParams.set("problem_alias", alias);
  url.searchParams.set("auth_token", token);

  const res = await fetch(url.toString(), { headers: authHeaders(token) });
  const data = await readJson(res);

  const languages = Array.isArray(data.languages)
    ? data.languages.filter((l): l is string => typeof l === "string")
    : [];
  const limits = asRecord(asRecord(data.settings).limits);

  return {
    languages,
    time_limit: typeof limits.TimeLimit === "string" ? limits.TimeLimit : undefined,
    memory_limit:
      typeof limits.MemoryLimit === "number" ? limits.MemoryLimit : undefined,
  };
}

function parseProblems(data: OmegaUpJson): OmegaUpProblem[] {
  const problems = data.problems;
  if (!Array.isArray(problems)) {
    return [];
  }
  const result: OmegaUpProblem[] = [];
  for (const row of problems) {
    if (!row || typeof row !== "object") continue;
    const item = row as Record<string, unknown>;
    if (typeof item.alias !== "string") continue;
    result.push({
      alias: item.alias,
      title: typeof item.title === "string" ? item.title : item.alias,
    });
  }
  return result;
}

export async function listContestProblems(token: string): Promise<OmegaUpProblem[]> {
  const contest = requireEnv("OMEGAUP_CONTEST_ALIAS");

  // Preferir details (incluye problems). auth_token en query + cookie ouat.
  const detailsUrl = new URL(apiUrl("/contest/details/"));
  detailsUrl.searchParams.set("contest_alias", contest);
  detailsUrl.searchParams.set("auth_token", token);

  const detailsRes = await fetch(detailsUrl.toString(), {
    headers: authHeaders(token),
  });
  const details = await readJson(detailsRes);
  const fromDetails = parseProblems(details);
  if (fromDetails.length > 0) {
    return fromDetails;
  }

  const problemsUrl = new URL(apiUrl("/contest/problems/"));
  problemsUrl.searchParams.set("contest_alias", contest);
  problemsUrl.searchParams.set("auth_token", token);

  const problemsRes = await fetch(problemsUrl.toString(), {
    headers: authHeaders(token),
  });
  return parseProblems(await readJson(problemsRes));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

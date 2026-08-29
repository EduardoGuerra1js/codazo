/**
 * Cliente PostgREST de Supabase (fetch, sin SDK).
 *
 * npx convex env set SUPABASE_URL https://xxxx.supabase.co
 * npx convex env set SUPABASE_SERVICE_ROLE_KEY eyJ...
 */

type SupabaseConfig = {
  url: string;
  key: string;
};

function config(): SupabaseConfig {
  const url = process.env.SUPABASE_URL
    ?.replace(/\/$/, "")
    .replace(/\/rest\/v1$/i, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Falta SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. Configúralas con npx convex env set",
    );
  }
  return { url, key };
}

function restHeaders(key: string, extra?: Record<string, string>): HeadersInit {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

async function rest<T>(
  pathAndQuery: string,
  init: RequestInit & { key: string; url: string },
): Promise<T> {
  const { url, key, ...req } = init;
  const res = await fetch(`${url}/rest/v1/${pathAndQuery}`, {
    ...req,
    headers: restHeaders(key, req.headers as Record<string, string> | undefined),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Supabase ${res.status}: ${text.slice(0, 300)}`);
  }
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}

export type UserRole = "student" | "teacher";

export type UserRow = {
  id: string;
  username: string;
  password_hash: string;
  display_name: string;
  role: UserRole;
  created_at: string;
};

export type PublicUser = {
  id: string;
  username: string;
  display_name: string;
  role: UserRole;
  created_at: string;
};

export type SubmitSummary = {
  id: string;
  user_id: string | null;
  alias: string;
  verdict: string;
  score: number;
  language: string | null;
  created_at: string;
};

export type SubmitRow = {
  id: string;
  user_id: string | null;
  alias: string;
  verdict: string;
  score: number;
  language: string | null;
  source: string | null;
  created_at: string;
};

export type HintSessionRow = {
  id: string;
  submit_id: string;
  alias: string;
  unlocked_level: number;
  ragflow_session_id: string | null;
  user_id: string | null;
  created_at: string;
};

export type HintMessageMeta = {
  prompt?: string;
  positions?: unknown;
  chunks?: unknown;
};

export type HintMessageRow = {
  id: string;
  session_id: string;
  level: number;
  role: "user" | "assistant";
  content: string;
  meta: HintMessageMeta | null;
  created_at: string;
};

function asRole(value: unknown): UserRole {
  return value === "teacher" ? "teacher" : "student";
}

export function toPublicUser(user: UserRow): PublicUser {
  return {
    id: user.id,
    username: user.username,
    display_name: user.display_name,
    role: asRole(user.role),
    created_at: user.created_at,
  };
}

export async function createUser(row: {
  username: string;
  password_hash: string;
  display_name: string;
  role?: UserRole;
}): Promise<PublicUser> {
  const { url, key } = config();
  try {
    const rows = await rest<UserRow[]>("users", {
      url,
      key,
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        username: row.username,
        password_hash: row.password_hash,
        display_name: row.display_name,
        role: row.role ?? "student",
      }),
    });
    const user = rows[0];
    if (!user) {
      throw new Error("Supabase no devolvió el usuario creado");
    }
    return toPublicUser(user);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/duplicate|unique|23505/i.test(message)) {
      throw new Error("username ya existe");
    }
    throw err;
  }
}

export async function getUserByUsername(
  username: string,
): Promise<UserRow | null> {
  const { url, key } = config();
  const rows = await rest<UserRow[]>(
    `users?username=eq.${encodeURIComponent(username)}&select=*&limit=1`,
    { url, key, method: "GET" },
  );
  return rows[0] ?? null;
}

export async function saveSubmit(row: {
  alias: string;
  verdict: string;
  score: number;
  user_id?: string;
  language?: string;
  source?: string;
}): Promise<SubmitRow> {
  const { url, key } = config();
  const body: Record<string, unknown> = {
    alias: row.alias,
    verdict: row.verdict,
    score: row.score,
  };
  if (row.user_id) {
    body.user_id = row.user_id;
  }
  if (row.language) {
    body.language = row.language;
  }
  if (row.source !== undefined) {
    body.source = row.source;
  }
  const rows = await rest<SubmitRow[]>("submits", {
    url,
    key,
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(body),
  });
  const submit = rows[0];
  if (!submit) {
    throw new Error("Supabase no devolvió el submit creado");
  }
  return submit;
}

export async function ensureHintSession(
  submitId: string,
  alias: string,
  userId?: string,
): Promise<HintSessionRow> {
  const { url, key } = config();
  const existing = await rest<HintSessionRow[]>(
    `hint_sessions?submit_id=eq.${encodeURIComponent(submitId)}&select=*`,
    { url, key, method: "GET" },
  );
  if (existing[0]) {
    return existing[0];
  }

  const body: Record<string, unknown> = {
    submit_id: submitId,
    alias,
    unlocked_level: 1,
  };
  if (userId) {
    body.user_id = userId;
  }

  try {
    return await insertHintSession(url, key, body);
  } catch (err) {
    const text = err instanceof Error ? err.message : "";
    if (!userId || !/user_id|PGRST204/i.test(text)) {
      throw err;
    }
    const { user_id: _userId, ...withoutUser } = body;
    return insertHintSession(url, key, withoutUser);
  }
}

async function insertHintSession(
  url: string,
  key: string,
  body: Record<string, unknown>,
): Promise<HintSessionRow> {
  const rows = await rest<HintSessionRow[]>("hint_sessions", {
    url,
    key,
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(body),
  });
  const session = rows[0];
  if (!session) {
    throw new Error("Supabase no devolvió la sesión de pistas");
  }
  return session;
}

export async function getHintSession(
  id: string,
): Promise<HintSessionRow | null> {
  const { url, key } = config();
  const rows = await rest<HintSessionRow[]>(
    `hint_sessions?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
    { url, key, method: "GET" },
  );
  return rows[0] ?? null;
}

export async function getSubmit(id: string): Promise<SubmitRow | null> {
  const { url, key } = config();
  const rows = await rest<SubmitRow[]>(
    `submits?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
    { url, key, method: "GET" },
  );
  return rows[0] ?? null;
}

export async function setHintSessionRagflowId(
  sessionId: string,
  ragflowSessionId: string,
): Promise<void> {
  const { url, key } = config();
  await rest(
    `hint_sessions?id=eq.${encodeURIComponent(sessionId)}`,
    {
      url,
      key,
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ ragflow_session_id: ragflowSessionId }),
    },
  );
}

export async function setUnlockedLevel(
  sessionId: string,
  unlockedLevel: number,
): Promise<void> {
  const { url, key } = config();
  await rest(`hint_sessions?id=eq.${encodeURIComponent(sessionId)}`, {
    url,
    key,
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ unlocked_level: unlockedLevel }),
  });
}

export async function insertHintMessage(row: {
  session_id: string;
  level: number;
  role: "user" | "assistant";
  content: string;
  meta?: HintMessageMeta | null;
}): Promise<HintMessageRow> {
  const { url, key } = config();
  const payload = { meta: null, ...row };
  try {
    return await insertHintMessageRow(url, key, payload);
  } catch (err) {
    const text = err instanceof Error ? err.message : "";
    if (!row.meta || !/meta|PGRST204/i.test(text)) {
      throw err;
    }
    const { meta: _meta, ...withoutMeta } = payload;
    return insertHintMessageRow(url, key, withoutMeta);
  }
}

async function insertHintMessageRow(
  url: string,
  key: string,
  body: Record<string, unknown>,
): Promise<HintMessageRow> {
  const rows = await rest<HintMessageRow[]>("hint_messages", {
    url,
    key,
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(body),
  });
  const msg = rows[0];
  if (!msg) {
    throw new Error("Supabase no devolvió el mensaje de pista");
  }
  return msg;
}

export async function listHintMessages(
  sessionId: string,
): Promise<HintMessageRow[]> {
  const { url, key } = config();
  return rest<HintMessageRow[]>(
    `hint_messages?session_id=eq.${encodeURIComponent(sessionId)}&select=*&order=created_at.asc&limit=1000`,
    { url, key, method: "GET" },
  );
}

export async function resetHintSession(sessionId: string): Promise<void> {
  const { url, key } = config();
  await rest(
    `hint_messages?session_id=eq.${encodeURIComponent(sessionId)}`,
    { url, key, method: "DELETE", headers: { Prefer: "return=minimal" } },
  );
  await rest(`hint_sessions?id=eq.${encodeURIComponent(sessionId)}`, {
    url,
    key,
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ unlocked_level: 1, ragflow_session_id: null }),
  });
}

export async function getUserById(id: string): Promise<UserRow | null> {
  const { url, key } = config();
  const rows = await rest<UserRow[]>(
    `users?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
    { url, key, method: "GET" },
  );
  return rows[0] ?? null;
}

export async function listStudents(): Promise<PublicUser[]> {
  const { url, key } = config();
  const rows = await rest<UserRow[]>(
    "users?role=eq.student&select=id,username,display_name,role,created_at&order=created_at.asc",
    { url, key, method: "GET" },
  );
  return rows.map(toPublicUser);
}

/** Historial sin `source` (el dashboard del profe no necesita el código). */
export async function listSubmitSummaries(): Promise<SubmitSummary[]> {
  const { url, key } = config();
  return rest<SubmitSummary[]>(
    "submits?select=id,user_id,alias,verdict,score,language,created_at&order=created_at.desc",
    { url, key, method: "GET" },
  );
}

export async function listHintSessions(): Promise<HintSessionRow[]> {
  const { url, key } = config();
  return rest<HintSessionRow[]>(
    "hint_sessions?select=id,submit_id,alias,unlocked_level,created_at&order=created_at.desc",
    { url, key, method: "GET" },
  );
}

export async function listSubmitsByUser(
  userId: string,
): Promise<SubmitSummary[]> {
  const { url, key } = config();
  return rest<SubmitSummary[]>(
    `submits?user_id=eq.${encodeURIComponent(userId)}&select=id,user_id,alias,verdict,score,language,created_at&order=created_at.desc`,
    { url, key, method: "GET" },
  );
}

export async function listHintSessionsBySubmitIds(
  submitIds: string[],
): Promise<HintSessionRow[]> {
  if (submitIds.length === 0) {
    return [];
  }
  const { url, key } = config();
  const inList = submitIds.join(",");
  return rest<HintSessionRow[]>(
    `hint_sessions?submit_id=in.(${inList})&select=id,submit_id,alias,unlocked_level,created_at&order=created_at.desc`,
    { url, key, method: "GET" },
  );
}

/** Solo session_id, level, role — para reportes (sin texto). */
export async function listHintMessageMeta(): Promise<
  Array<{ session_id: string; level: number; role: string }>
> {
  const { url, key } = config();
  return rest(
    "hint_messages?select=session_id,level,role&order=created_at.asc",
    { url, key, method: "GET" },
  );
}

export type ProgressStatus = "started" | "in_progress" | "solved";

export type ProgressRow = {
  id: string;
  user_id: string;
  alias: string;
  status: ProgressStatus;
  last_verdict: string | null;
  best_score: number;
  submit_count: number;
  hint_level: number;
  updated_at: string;
};

function statusRank(status: ProgressStatus): number {
  if (status === "solved") return 2;
  if (status === "in_progress") return 1;
  return 0;
}

function asProgressStatus(value: unknown): ProgressStatus {
  if (value === "solved" || value === "in_progress" || value === "started") {
    return value;
  }
  return "started";
}

export async function getProgress(
  userId: string,
  alias: string,
): Promise<ProgressRow | null> {
  const { url, key } = config();
  const rows = await rest<ProgressRow[]>(
    `progress?user_id=eq.${encodeURIComponent(userId)}&alias=eq.${encodeURIComponent(alias)}&select=*&limit=1`,
    { url, key, method: "GET" },
  );
  return rows[0] ?? null;
}

export async function listProgressByUser(userId: string): Promise<ProgressRow[]> {
  const { url, key } = config();
  return rest<ProgressRow[]>(
    `progress?user_id=eq.${encodeURIComponent(userId)}&select=*&order=updated_at.desc`,
    { url, key, method: "GET" },
  );
}

export async function upsertProgress(input: {
  user_id: string;
  alias: string;
  status: ProgressStatus;
  last_verdict?: string;
  score?: number;
  hint_level?: number;
  inc_submit?: boolean;
}): Promise<ProgressRow> {
  const existing = await getProgress(input.user_id, input.alias);
  const nextStatus =
    existing && statusRank(existing.status) > statusRank(input.status)
      ? existing.status
      : input.status;
  const body = {
    user_id: input.user_id,
    alias: input.alias,
    status: nextStatus,
    last_verdict: input.last_verdict ?? existing?.last_verdict ?? null,
    best_score: Math.max(existing?.best_score ?? 0, input.score ?? 0),
    submit_count: (existing?.submit_count ?? 0) + (input.inc_submit ? 1 : 0),
    hint_level: Math.max(existing?.hint_level ?? 0, input.hint_level ?? 0),
    updated_at: new Date().toISOString(),
  };

  const { url, key } = config();
  if (existing) {
    const rows = await rest<ProgressRow[]>(
      `progress?id=eq.${encodeURIComponent(existing.id)}`,
      {
        url,
        key,
        method: "PATCH",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(body),
      },
    );
    const row = rows[0];
    if (!row) throw new Error("Supabase no actualizó el progreso");
    return { ...row, status: asProgressStatus(row.status) };
  }

  const rows = await rest<ProgressRow[]>("progress", {
    url,
    key,
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify(body),
  });
  const row = rows[0];
  if (!row) throw new Error("Supabase no guardó el progreso");
  return { ...row, status: asProgressStatus(row.status) };
}

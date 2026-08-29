import { FALLBACK_PROBLEMS } from './catalog'

// El slash final rompe todas las rutas: Convex responde 404 ante `//health`.
export const API_BASE = (
  (import.meta.env.VITE_API_BASE as string | undefined) ?? 'http://127.0.0.1:3211'
).replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  if (!res.ok) {
    let msg = res.statusText
    try {
      const body = await res.json()
      msg = body?.error ?? msg
    } catch {
      // ignore
    }
    throw new ApiError(res.status, msg)
  }
  return res.json() as Promise<T>
}

export type Role = 'student' | 'teacher'

export interface PublicUser {
  id: string
  username: string
  display_name?: string
  role: Role
  created_at: string
}

export interface Problem {
  alias: string
  title: string
  topic: string
  rag_query: string
  statement_url: string
  statement?: string
  statement_images?: Record<string, string>
  /** Lenguajes que acepta OmegaUp para este problema (['cat'] = salida literal). */
  languages?: string[]
  time_limit?: string
  memory_limit?: number
}

export interface SubmitResult {
  alias: string
  verdict: 'AC' | 'WA' | 'TLE' | 'CE' | string
  score: number
  submit_id: string
  hint_session_id: string
  user_id: string
  topic: string
  rag_query: string
}

export interface HintLevelMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  created_at: string
  level: number
  meta?: {
    positions?: [number, number, number, number, number][]
    chunks?: RagChunk[]
    prompt?: string
  }
}

export interface HintLevel {
  id: number
  title: string
  status: 'locked' | 'open' | 'done'
  unlocked: boolean
  answered: boolean
  messages?: HintLevelMessage[]
}

export interface HintSession {
  hint_session_id: string
  submit_id: string
  alias: string
  unlocked_level: number
  levels: HintLevel[]
}

export interface RagChunk {
  id?: string
  content?: string
  positions?: [number, number, number, number, number][]
}

export interface HintResponse {
  answer: string
  positions?: [number, number, number, number, number][]
  chunks?: RagChunk[]
  unlocked_level: number
  topic: string
  rag_query: string
  levels: HintLevel[]
}

export interface ReportSession {
  hint_session_id: string
  submit_id: string
  alias: string
  unlocked_level: number
  levels: HintLevel[]
}

export type ProgressStatus = 'started' | 'in_progress' | 'solved'

export interface ProgressRow {
  id?: string
  user_id?: string
  alias: string
  status: ProgressStatus
  last_verdict?: string | null
  best_score?: number | null
  submit_count?: number | null
  hint_level?: number | null
  updated_at?: string
}

export interface UserReport {
  user: PublicUser
  levels: HintLevel[]
  sessions: ReportSession[]
}

export interface TeacherStudentRow {
  id: string
  username: string
  display_name?: string
  submit_count: number
  accepted_count: number
  max_hint_level: number
  last_submit?: { alias: string; verdict: string; score: number; created_at: string }
  next_problem?: { alias: string; title: string; topic: string; reason: 'recuperar' | 'siguiente' }
}

export interface TeacherSubmit {
  id: string
  alias: string
  language: string
  score: number
  verdict: string
  created_at: string
  user_id: string
}

export interface TeacherHintSessionSummary {
  id: string
  alias: string
  submit_id: string
  unlocked_level: number
  created_at: string
}

export interface TeacherStudentDetail {
  student: TeacherStudentRow
  submits: TeacherSubmit[]
  hint_sessions: TeacherHintSessionSummary[]
}

export interface TeacherDashboard {
  contest: { alias: string; problem_count: number }
  totals: { students: number; submits: number; accepted: number }
  problems: {
    alias: string
    title: string
    topic: string
    attempts: number
    accepted: number
    wrong: number
    students_attempted: number
    students_accepted: number
  }[]
  students: TeacherStudentRow[]
}

/** OmegaUp a veces manda el alias crudo; el catálogo local tiene el nombre legible. */
function displayTitle(title: string, alias: string): string {
  const catalog = FALLBACK_PROBLEMS.find((p) => p.alias === alias)
  if (catalog?.title) return catalog.title
  const raw = (title || alias).trim()
  if (/\s/.test(raw) || !/[_-]/.test(raw)) return raw
  const words = raw.replace(/[_-]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export const api = {
  health: () => request<{ status: string }>('/health'),

  problems: async () =>
    (await request<Problem[]>('/problems')).map((p) => ({ ...p, title: displayTitle(p.title, p.alias) })),

  register: (body: { username: string; password: string; display_name?: string; role?: Role }) =>
    request<PublicUser>('/users', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { username: string; password: string }) =>
    request<PublicUser>('/login', { method: 'POST', body: JSON.stringify(body) }),

  submit: (body: { alias: string; language: string; source: string; user_id?: string }) =>
    request<SubmitResult>('/submit', { method: 'POST', body: JSON.stringify(body) }),

  askHint: (body: { hint_session_id: string; user_id: string; level: 1 | 2 | 3; question?: string }) =>
    request<HintResponse>('/hints', { method: 'POST', body: JSON.stringify(body) }),

  resetHint: (body: { hint_session_id: string; user_id: string }) =>
    request<HintSession>('/hints/reset', { method: 'POST', body: JSON.stringify(body) }),

  hintsBySession: (hintSessionId: string, userId: string) =>
    request<HintSession>(
      `/hints?hint_session_id=${encodeURIComponent(hintSessionId)}&user_id=${encodeURIComponent(userId)}`,
    ),

  hintsByUser: (userId: string) =>
    request<{ user_id: string; sessions: HintSession[] }>(`/hints?user_id=${encodeURIComponent(userId)}`),

  report: (userId: string) => request<UserReport>(`/report?user_id=${encodeURIComponent(userId)}`),

  progress: (userId: string, alias?: string) =>
    request<{ user_id: string; progress: ProgressRow[] }>(
      `/progress?user_id=${encodeURIComponent(userId)}${alias ? `&alias=${encodeURIComponent(alias)}` : ''}`,
    ),

  recordProgress: (body: {
    user_id: string
    alias: string
    status: ProgressStatus
    last_verdict?: string
    score?: number
    hint_level?: number
  }) => request<ProgressRow>('/progress', { method: 'POST', body: JSON.stringify(body) }),

  reportDownloadUrl: (userId: string) => `${API_BASE}/report?user_id=${encodeURIComponent(userId)}&download=1`,

  teacherDashboard: (teacherId: string) =>
    request<TeacherDashboard>(`/teacher?teacher_id=${encodeURIComponent(teacherId)}`),

  teacherStudent: (teacherId: string, studentId: string) =>
    request<TeacherStudentDetail>(
      `/teacher/student?teacher_id=${encodeURIComponent(teacherId)}&student_id=${encodeURIComponent(studentId)}`,
    ),

  teacherReportDownloadUrl: (teacherId: string) =>
    `${API_BASE}/teacher/report?teacher_id=${encodeURIComponent(teacherId)}&download=1`,
}

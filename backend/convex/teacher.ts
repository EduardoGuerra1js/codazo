import { v } from "convex/values";
import { action } from "./_generated/server";
import { mappingForAlias, recommendNextProblem } from "./catalog";
import { listContestProblems, loginOmegaUp } from "./omegaup";
import {
  getUserById,
  listHintMessageMeta,
  listHintSessions,
  listStudents,
  listSubmitSummaries,
  type HintSessionRow,
  type PublicUser,
  type SubmitSummary,
} from "./supabase";
import { LEVEL_META, mergeLevels, type LevelStatus } from "./levels";

async function requireTeacher(teacherId: string) {
  const user = await getUserById(teacherId);
  if (!user || user.role !== "teacher") {
    throw new Error("no autorizado");
  }
  return user;
}

function isAccepted(verdict: string): boolean {
  return verdict === "AC";
}

function problemStats(
  pack: Array<{ alias: string; title: string }>,
  submits: SubmitSummary[],
) {
  return pack.map((p) => {
    const rows = submits.filter((s) => s.alias === p.alias);
    const studentsAttempted = new Set(
      rows.map((s) => s.user_id).filter((id): id is string => Boolean(id)),
    );
    const studentsAccepted = new Set(
      rows
        .filter((s) => isAccepted(s.verdict) && s.user_id)
        .map((s) => s.user_id as string),
    );
    return {
      alias: p.alias,
      title: p.title,
      topic: mappingForAlias(p.alias).topic,
      attempts: rows.length,
      accepted: rows.filter((s) => isAccepted(s.verdict)).length,
      wrong: rows.filter((s) => !isAccepted(s.verdict)).length,
      students_attempted: studentsAttempted.size,
      students_accepted: studentsAccepted.size,
    };
  });
}

function studentRow(
  student: PublicUser,
  submits: SubmitSummary[],
  sessions: HintSessionRow[],
  pack: Array<{ alias: string; title: string }>,
) {
  const mine = submits.filter((s) => s.user_id === student.id);
  const submitIds = new Set(mine.map((s) => s.id));
  const mySessions = sessions.filter((h) => submitIds.has(h.submit_id));
  const last = mine[0] ?? null;
  const maxHint = mySessions.reduce(
    (acc, h) => Math.max(acc, h.unlocked_level),
    0,
  );
  return {
    id: student.id,
    username: student.username,
    display_name: student.display_name,
    submit_count: mine.length,
    accepted_count: mine.filter((s) => isAccepted(s.verdict)).length,
    max_hint_level: maxHint,
    last_submit: last
      ? {
          alias: last.alias,
          verdict: last.verdict,
          score: last.score,
          created_at: last.created_at,
        }
      : null,
    next_problem: recommendNextProblem({
      pack,
      submitsNewestFirst: mine,
    }),
  };
}

async function loadPack(): Promise<Array<{ alias: string; title: string }>> {
  try {
    const token = await loginOmegaUp();
    const problems = await listContestProblems(token);
    if (problems.length > 0) {
      return problems;
    }
  } catch (err) {
    console.error("teacher: no se pudo listar el contest", err);
  }
  return [];
}

export const dashboard = action({
  args: { teacher_id: v.string() },
  handler: async (_ctx, { teacher_id }) => {
    await requireTeacher(teacher_id);
    const contestAlias = process.env.OMEGAUP_CONTEST_ALIAS ?? "";
    const [pack, students, submits, sessions] = await Promise.all([
      loadPack(),
      listStudents(),
      listSubmitSummaries(),
      listHintSessions(),
    ]);

    const problems = problemStats(pack, submits);
    const roster = students.map((s) =>
      studentRow(s, submits, sessions, pack),
    );

    return {
      contest: {
        alias: contestAlias,
        problem_count: pack.length,
      },
      totals: {
        students: students.length,
        submits: submits.length,
        accepted: submits.filter((s) => isAccepted(s.verdict)).length,
      },
      problems,
      students: roster,
    };
  },
});

export const student = action({
  args: { teacher_id: v.string(), student_id: v.string() },
  handler: async (_ctx, { teacher_id, student_id }) => {
    await requireTeacher(teacher_id);
    const [students, submits, sessions, pack] = await Promise.all([
      listStudents(),
      listSubmitSummaries(),
      listHintSessions(),
      loadPack(),
    ]);
    const student = students.find((s) => s.id === student_id);
    if (!student) {
      throw new Error("alumno no encontrado");
    }
    const mine = submits.filter((s) => s.user_id === student.id);
    const submitIds = new Set(mine.map((s) => s.id));
    const mySessions = sessions.filter((h) => submitIds.has(h.submit_id));
    return {
      student: studentRow(student, submits, sessions, pack),
      submits: mine,
      hint_sessions: mySessions.map((h) => ({
        id: h.id,
        submit_id: h.submit_id,
        alias: h.alias,
        unlocked_level: h.unlocked_level,
        created_at: h.created_at,
      })),
    };
  },
});

/** JSON de clase: conteo por nivel 1–3 + estado de cada alumno (para el reporte del Front). */
export const report = action({
  args: { teacher_id: v.string() },
  handler: async (_ctx, { teacher_id }) => {
    await requireTeacher(teacher_id);
    const contestAlias = process.env.OMEGAUP_CONTEST_ALIAS ?? "";
    const [students, submits, sessions, msgMeta] = await Promise.all([
      listStudents(),
      listSubmitSummaries(),
      listHintSessions(),
      listHintMessageMeta(),
    ]);

    const people = students.map((student) => {
      const mine = submits.filter((s) => s.user_id === student.id);
      const submitIds = new Set(mine.map((s) => s.id));
      const mySessions = sessions.filter((h) => submitIds.has(h.submit_id));
      const sessionPayload = mySessions.map((h) => ({
        unlocked_level: h.unlocked_level,
        messages: msgMeta.filter((m) => m.session_id === h.id),
      }));
      return {
        id: student.id,
        username: student.username,
        display_name: student.display_name,
        levels: mergeLevels(sessionPayload),
      };
    });

    const byLevel = LEVEL_META.map(({ id, title }) => {
      const counts = { done: 0, open: 0, locked: 0 };
      for (const p of people) {
        const st = p.levels.find((l) => l.id === id)?.status ?? "locked";
        counts[st] += 1;
      }
      return {
        id,
        title,
        ...counts,
        total: people.length,
      };
    });

    return {
      contest: contestAlias,
      student_count: people.length,
      levels: byLevel,
      students: people,
    };
  },
});

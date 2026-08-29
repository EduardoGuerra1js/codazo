import { v } from "convex/values";
import { action } from "./_generated/server";
import { mappingForAlias, recommendNextProblem } from "./catalog";
import { listContestProblems, loginOmegaUp } from "./omegaup";
import {
  getUserById,
  listHintSessions,
  listStudents,
  listSubmitSummaries,
  type HintSessionRow,
  type PublicUser,
  type SubmitSummary,
} from "./supabase";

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

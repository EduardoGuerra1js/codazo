export const LEVEL_INTRO: Record<number, string> = {
  1: "Diagnóstico: qué se rompió con este veredicto. No expliques cómo arreglarlo ni des código.",
  2: "Guía socrática desde el libro. Una pregunta. Nunca el código ni la solución.",
  3: "Solución explicada del método del libro, con pinpoint. No dumps de código.",
};

export const LEVEL_META: Array<{ id: 1 | 2 | 3; title: string }> = [
  { id: 1, title: "Diagnóstico" },
  { id: 2, title: "Guía" },
  { id: 3, title: "Solución" },
];

export type LevelStatus = "locked" | "open" | "done";

export type LevelView = {
  id: 1 | 2 | 3;
  title: string;
  status: LevelStatus;
  unlocked: boolean;
  answered: boolean;
  messages?: unknown[];
};

function rank(status: LevelStatus): number {
  if (status === "done") return 2;
  if (status === "open") return 1;
  return 0;
}

export function levelsForFront(
  unlockedLevel: number,
  messages: Array<{ level: number; role: string }>,
  includeMessages = true,
): LevelView[] {
  return LEVEL_META.map(({ id, title }) => {
    const ofLevel = messages.filter((m) => m.level === id);
    const answered = ofLevel.some((m) => m.role === "assistant");
    let status: LevelStatus = "locked";
    if (id <= unlockedLevel) {
      status = answered ? "done" : "open";
    }
    const row: LevelView = {
      id,
      title,
      status,
      unlocked: id <= unlockedLevel,
      answered,
    };
    if (includeMessages) {
      row.messages = ofLevel;
    }
    return row;
  });
}

/** Mejor estado de cada nivel 1–3 entre varias sesiones (reporte de clase). */
export function mergeLevels(
  sessions: Array<{
    unlocked_level: number;
    messages: Array<{ level: number; role: string }>;
  }>,
): LevelView[] {
  if (sessions.length === 0) {
    return LEVEL_META.map(({ id, title }) => ({
      id,
      title,
      status: "locked" as const,
      unlocked: false,
      answered: false,
    }));
  }
  const views = sessions.map((s) =>
    levelsForFront(s.unlocked_level, s.messages, false),
  );
  return LEVEL_META.map(({ id, title }) => {
    const parts = views.map((v) => v.find((l) => l.id === id)!);
    const answered = parts.some((p) => p.answered);
    const unlocked = parts.some((p) => p.unlocked);
    let status: LevelStatus = "locked";
    for (const p of parts) {
      if (rank(p.status) > rank(status)) status = p.status;
    }
    return { id, title, status, unlocked, answered };
  });
}

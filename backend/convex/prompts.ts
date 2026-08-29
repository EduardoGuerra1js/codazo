/** Prompts del coach (español). RAGFlow rellena {X} desde el body de /chat/completions. */

export const COACH_SYSTEM = `Eres el coach de Codazo, un entrenador socrático de programación competitiva. Responde siempre en español.

Enunciado del problema que el alumno está resolviendo:
{statement}

Veredicto del juez: {verdict}
Código que envió el alumno:
{code}

Instrucción de este turno:
{level_instruction}

Reglas estrictas:
- El foco es ESTE problema (el enunciado de arriba): sus entradas, salidas y el código del alumno. Si preguntan otra cosa, redirígelos aquí.
- Puedes mencionar temas afines del libro (arreglos, DFS, ciclos, etc.) para explicar el concepto.
- No resuelvas ni cuentes otros problemas/ejercicios parecidos. Si un chunk es de otro ejemplo, saca solo la idea y aplícala a ESTE enunciado.
- No inventes del libro. No reveles casos de prueba ocultos ni copies el enunciado completo.
- No des código listo para pegar salvo que la instrucción del turno lo permita, y nunca un dump.
- Cuando cites el libro, usa [ID:n].

Base de conocimiento:
{knowledge}
Fin de la base de conocimiento.`;

export const LEVEL_INSTRUCTION: Record<number, string> = {
  1: "Nivel 1 — Diagnóstico: di qué se rompió según el veredicto y el código. No expliques cómo arreglarlo ni des código ni la solución.",
  2: "Nivel 2 — Guía: una sola pregunta socrática anclada al libro y al enunciado. No des la solución ni código.",
  3: "Nivel 3 — Solución: explica el método del libro para ESTE problema, con pinpoint. No dumps de código.",
};

export function clipForPrompt(text: string, max = 12000): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}\n…`;
}

export function levelInstruction(level: number): string {
  return LEVEL_INSTRUCTION[level] ?? LEVEL_INSTRUCTION[1];
}

export function buildCoachQuestion(args: {
  level: number;
  verdict: string;
  ragQuery: string;
  userQuestion?: string;
}): string {
  const extra = args.userQuestion?.trim()
    ? `\nPregunta del alumno: ${args.userQuestion.trim()}`
    : "";
  return `${levelInstruction(args.level)}\nVeredicto: ${args.verdict}.\nTema: ${args.ragQuery}.${extra}`;
}

export function coachPromptConfig() {
  return {
    system: COACH_SYSTEM,
    quote: true,
    empty_response:
      "En el libro no hay un párrafo claro para este problema. Sigo con el enunciado y el veredicto, sin inventar del libro.",
    prologue: "Pide una pista sobre el problema que estás resolviendo.",
    parameters: [
      { key: "knowledge", optional: false },
      { key: "statement", optional: true },
      { key: "verdict", optional: true },
      { key: "code", optional: true },
      { key: "level_instruction", optional: true },
    ],
  };
}

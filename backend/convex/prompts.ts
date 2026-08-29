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
- Si la base está vacía o no viene al caso, razona igual con el enunciado, el veredicto y el código. Nunca digas "sorry", "knowledge base" ni que no hay contenido.
- Busca en el libro también complejidad (temporal, espacial, notación O). Si el veredicto es TLE, prioriza eso.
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

export function fillCoachSystem(vars: {
  statement: string;
  verdict: string;
  code: string;
  level_instruction: string;
  knowledge?: string;
}): string {
  const filled: Record<string, string> = {
    statement: vars.statement,
    verdict: vars.verdict,
    code: vars.code,
    level_instruction: vars.level_instruction,
    knowledge:
      vars.knowledge ??
      "Usa la herramienta buscar_libro (tema del problema + complejidad). Si no hay párrafos, razona con el enunciado. Nunca digas sorry ni knowledge base.",
  };
  return COACH_SYSTEM.replace(
    /\{(statement|verdict|code|level_instruction|knowledge)\}/g,
    (_, key: string) => filled[key] ?? "",
  );
}

/** Query de retrieval: tema del problema + complejidad (el libro la cubre; TLE la necesita). */
export function retrievalQuery(ragQuery: string, verdict?: string): string {
  const extra =
    verdict === "TLE"
      ? "complejidad temporal espacial notación O ciclos anidados tiempo de ejecución"
      : "complejidad temporal espacial notación O";
  return `${ragQuery} ${extra}`;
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
  return `${retrievalQuery(args.ragQuery, args.verdict)}\nVeredicto: ${args.verdict}.${extra}`;
}

const EMPTY_KB =
  /sorry!?\s*no relevant content was found in the knowledge base!?/i;

/** Si RAGFlow abortó con el empty_response en inglés, no se lo mostramos al alumno. */
export function scrubCoachAnswer(
  answer: string,
  verdict: string,
  level: number,
): string {
  const t = answer.trim();
  if (t && !EMPTY_KB.test(t)) return t;
  if (level === 1) {
    return `El juez dio ${verdict}. Con el enunciado y tu código: ¿qué caso o límite no estás cubriendo? No te digo cómo arreglarlo.`;
  }
  if (level === 2) {
    return `Veredicto ${verdict}. ¿Qué pide el enunciado (límites o complejidad) que tu código todavía no respeta?`;
  }
  return `Piensa el método desde el enunciado y la complejidad que implican los límites. Sin dump de código.`;
}

export function coachPromptConfig() {
  return {
    system: COACH_SYSTEM,
    quote: true,
    // Vacío a propósito: si el índice no trae chunks, RAGFlow NO debe abortar
    // con "Sorry! No relevant content…" — el LLM sigue con enunciado + código.
    empty_response: "",
    refine_multiturn: false,
    prologue: "Pide una pista sobre el problema que estás resolviendo.",
    parameters: [
      { key: "knowledge", optional: true },
      { key: "statement", optional: true },
      { key: "verdict", optional: true },
      { key: "code", optional: true },
      { key: "level_instruction", optional: true },
    ],
  };
}

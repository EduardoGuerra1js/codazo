import { httpRouter } from "convex/server";
import { api } from "./_generated/api";
import { httpAction } from "./_generated/server";

const http = httpRouter();

function corsHeaders(request: Request): Headers {
  const allowed = process.env.CLIENT_ORIGIN ?? "*";
  const requestOrigin = request.headers.get("Origin");
  const origin = allowed === "*" ? (requestOrigin ?? "*") : allowed;
  return new Headers({
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  });
}

function jsonResponse(
  request: Request,
  body: unknown,
  status = 200,
  extra?: Record<string, string>,
): Response {
  const headers = corsHeaders(request);
  headers.set("Content-Type", "application/json");
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      headers.set(k, v);
    }
  }
  const pretty = extra?.["Content-Disposition"]?.includes("attachment");
  const payload = pretty ? JSON.stringify(body, null, 2) : JSON.stringify(body);
  return new Response(payload, { status, headers });
}

function downloadHeaders(filename: string): Record<string, string> {
  return {
    "Content-Disposition": `attachment; filename="${filename}"`,
  };
}

function downloadName(username: string): string {
  const safe = username.replace(/[^a-z0-9_-]/gi, "_") || "alumno";
  return `codazo-reporte-${safe}.json`;
}

function publicError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  return (
    raw.split("\n")[0].replace(/^Uncaught Error:\s*/i, "").trim() || fallback
  );
}

const corsPreflight = httpAction(async (_, request) => {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
});

http.route({
  path: "/submit",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let payload: {
      alias?: unknown;
      language?: unknown;
      source?: unknown;
      user_id?: unknown;
    };
    try {
      payload = await request.json();
    } catch {
      return jsonResponse(request, { error: "JSON inválido" }, 400);
    }

    const { alias, language, source, user_id } = payload;
    if (
      typeof alias !== "string" ||
      typeof language !== "string" ||
      typeof source !== "string"
    ) {
      return jsonResponse(
        request,
        { error: "Se requieren alias, language y source (string)" },
        400,
      );
    }
    if (typeof user_id !== "string" || !user_id.trim()) {
      return jsonResponse(
        request,
        { error: "Se requiere user_id (id del login)" },
        400,
      );
    }

    try {
      const result = await ctx.runAction(api.submit.run, {
        alias,
        language,
        source,
        user_id: user_id.trim(),
      });
      return jsonResponse(request, result);
    } catch (err) {
      const message = publicError(err, "Error al enviar");
      const status = /problemNotFound|problem not found/i.test(message)
        ? 400
        : /no encontrado/i.test(message)
          ? 404
          : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/submit", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/problems",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const alias = new URL(request.url).searchParams.get("alias") ?? undefined;
    try {
      const problems = await ctx.runAction(api.problems.list, { alias });
      return jsonResponse(request, problems);
    } catch (err) {
      const message = publicError(err, "Error al listar problemas");
      const status = /no encontrado/i.test(message) ? 404 : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/problems", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/users",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let payload: {
      username?: unknown;
      password?: unknown;
      display_name?: unknown;
      role?: unknown;
    };
    try {
      payload = await request.json();
    } catch {
      return jsonResponse(request, { error: "JSON inválido" }, 400);
    }
    const { username, password, display_name, role } = payload;
    if (typeof username !== "string" || typeof password !== "string") {
      return jsonResponse(
        request,
        { error: "Se requieren username y password" },
        400,
      );
    }
    if (display_name !== undefined && typeof display_name !== "string") {
      return jsonResponse(request, { error: "display_name debe ser string" }, 400);
    }
    if (
      role !== undefined &&
      role !== "student" &&
      role !== "teacher"
    ) {
      return jsonResponse(request, { error: "role debe ser student o teacher" }, 400);
    }
    try {
      const user = await ctx.runAction(api.users.create, {
        username,
        password,
        display_name,
        role,
      });
      return jsonResponse(request, user, 201);
    } catch (err) {
      const message =
        publicError(err, "Error al crear usuario");
      const status =
        /vacío|al menos|solo admite|ya existe/i.test(message) ? 400 : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/users", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/login",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let payload: { username?: unknown; password?: unknown };
    try {
      payload = await request.json();
    } catch {
      return jsonResponse(request, { error: "JSON inválido" }, 400);
    }
    const { username, password } = payload;
    if (typeof username !== "string" || typeof password !== "string") {
      return jsonResponse(
        request,
        { error: "Se requieren username y password" },
        400,
      );
    }
    try {
      const user = await ctx.runAction(api.users.login, { username, password });
      return jsonResponse(request, user);
    } catch (err) {
      const message =
        publicError(err, "Error al iniciar sesión");
      const status = /credenciales inválidas/i.test(message) ? 401 : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/login", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/teacher",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const teacher_id = new URL(request.url).searchParams.get("teacher_id");
    if (!teacher_id) {
      return jsonResponse(request, { error: "Falta teacher_id" }, 400);
    }
    try {
      const result = await ctx.runAction(api.teacher.dashboard, { teacher_id });
      return jsonResponse(request, result);
    } catch (err) {
      const message =
        publicError(err, "Error al cargar dashboard");
      const status = /no autorizado/i.test(message) ? 403 : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/teacher", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/teacher/report",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const teacher_id = new URL(request.url).searchParams.get("teacher_id");
    if (!teacher_id) {
      return jsonResponse(request, { error: "Falta teacher_id" }, 400);
    }
    try {
      const result = await ctx.runAction(api.teacher.report, { teacher_id });
      const url = new URL(request.url);
      const extra =
        url.searchParams.get("download") === "1"
          ? downloadHeaders("codazo-reporte-clase.json")
          : undefined;
      return jsonResponse(request, result, 200, extra);
    } catch (err) {
      const message =
        publicError(err, "Error al cargar reporte");
      const status = /no autorizado/i.test(message) ? 403 : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({
  path: "/teacher/report",
  method: "OPTIONS",
  handler: corsPreflight,
});

http.route({
  path: "/teacher/student",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const teacher_id = url.searchParams.get("teacher_id");
    const student_id = url.searchParams.get("student_id");
    if (!teacher_id || !student_id) {
      return jsonResponse(
        request,
        { error: "Se requieren teacher_id y student_id" },
        400,
      );
    }
    try {
      const result = await ctx.runAction(api.teacher.student, {
        teacher_id,
        student_id,
      });
      return jsonResponse(request, result);
    } catch (err) {
      const message =
        publicError(err, "Error al cargar alumno");
      const status = /no autorizado/i.test(message)
        ? 403
        : /no encontrado/i.test(message)
          ? 404
          : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({
  path: "/teacher/student",
  method: "OPTIONS",
  handler: corsPreflight,
});

http.route({
  path: "/hints",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let payload: {
      hint_session_id?: unknown;
      user_id?: unknown;
      level?: unknown;
      question?: unknown;
    };
    try {
      payload = await request.json();
    } catch {
      return jsonResponse(request, { error: "JSON inválido" }, 400);
    }
    const { hint_session_id, user_id, level, question } = payload;
    const levelNum =
      typeof level === "number" ? level : Number(level);
    if (typeof hint_session_id !== "string" || !Number.isInteger(levelNum)) {
      return jsonResponse(
        request,
        { error: "Se requieren hint_session_id (string) y level (1|2|3)" },
        400,
      );
    }
    if (typeof user_id !== "string" || !user_id.trim()) {
      return jsonResponse(
        request,
        { error: "Se requiere user_id (id del login)" },
        400,
      );
    }
    if (question !== undefined && typeof question !== "string") {
      return jsonResponse(request, { error: "question debe ser string" }, 400);
    }
    try {
      const result = await ctx.runAction(api.hints.ask, {
        hint_session_id,
        user_id: user_id.trim(),
        level: levelNum,
        question,
      });
      return jsonResponse(request, result);
    } catch (err) {
      const message = publicError(err, "Error al pedir pista");
      const status = /Candado|level debe/i.test(message)
        ? 400
        : /no es tuya/i.test(message)
          ? 403
          : /no encontrad/i.test(message)
            ? 404
            : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/hints", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/hints/reset",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let payload: { hint_session_id?: unknown; user_id?: unknown };
    try {
      payload = await request.json();
    } catch {
      return jsonResponse(request, { error: "JSON inválido" }, 400);
    }
    const { hint_session_id, user_id } = payload;
    if (typeof hint_session_id !== "string") {
      return jsonResponse(request, { error: "Se requiere hint_session_id" }, 400);
    }
    if (typeof user_id !== "string" || !user_id.trim()) {
      return jsonResponse(request, { error: "Se requiere user_id (id del login)" }, 400);
    }
    try {
      const result = await ctx.runAction(api.hints.reset, {
        hint_session_id,
        user_id: user_id.trim(),
      });
      return jsonResponse(request, result);
    } catch (err) {
      const message = publicError(err, "Error al reiniciar el chat");
      const status = /no es tuya/i.test(message)
        ? 403
        : /no encontrad/i.test(message)
          ? 404
          : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/hints/reset", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/report",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const user_id = url.searchParams.get("user_id");
    if (!user_id) {
      return jsonResponse(request, { error: "Falta user_id" }, 400);
    }
    try {
      const result = await ctx.runAction(api.hints.reportForUser, { user_id });
      const extra =
        url.searchParams.get("download") === "1"
          ? downloadHeaders(downloadName(result.user.username))
          : undefined;
      return jsonResponse(request, result, 200, extra);
    } catch (err) {
      const message =
        publicError(err, "Error al generar reporte");
      const status = /no encontrado/i.test(message) ? 404 : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/report", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/progress",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    let payload: {
      user_id?: unknown;
      alias?: unknown;
      status?: unknown;
      last_verdict?: unknown;
      score?: unknown;
      hint_level?: unknown;
    };
    try {
      payload = await request.json();
    } catch {
      return jsonResponse(request, { error: "JSON inválido" }, 400);
    }
    const { user_id, alias, status, last_verdict, score, hint_level } = payload;
    if (typeof user_id !== "string" || !user_id.trim()) {
      return jsonResponse(request, { error: "Se requiere user_id" }, 400);
    }
    if (typeof alias !== "string" || !alias.trim()) {
      return jsonResponse(request, { error: "Se requiere alias" }, 400);
    }
    if (typeof status !== "string") {
      return jsonResponse(
        request,
        { error: "Se requiere status: started | in_progress | solved" },
        400,
      );
    }
    if (last_verdict !== undefined && typeof last_verdict !== "string") {
      return jsonResponse(request, { error: "last_verdict debe ser string" }, 400);
    }
    if (score !== undefined && typeof score !== "number") {
      return jsonResponse(request, { error: "score debe ser number" }, 400);
    }
    if (hint_level !== undefined && typeof hint_level !== "number") {
      return jsonResponse(request, { error: "hint_level debe ser number" }, 400);
    }
    try {
      const row = await ctx.runAction(api.progress.record, {
        user_id: user_id.trim(),
        alias: alias.trim(),
        status,
        last_verdict,
        score,
        hint_level,
      });
      return jsonResponse(request, row);
    } catch (err) {
      const message = publicError(err, "Error al guardar progreso");
      const statusCode = /status debe|alias vacío/i.test(message)
        ? 400
        : /no encontrado/i.test(message)
          ? 404
          : 502;
      return jsonResponse(request, { error: message }, statusCode);
    }
  }),
});

http.route({
  path: "/progress",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const user_id = url.searchParams.get("user_id");
    if (!user_id) {
      return jsonResponse(request, { error: "Falta user_id" }, 400);
    }
    try {
      const result = await ctx.runAction(api.progress.list, {
        user_id,
        alias: url.searchParams.get("alias") ?? undefined,
      });
      return jsonResponse(request, result);
    } catch (err) {
      const message = publicError(err, "Error al leer progreso");
      const status = /no encontrado/i.test(message) ? 404 : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({ path: "/progress", method: "OPTIONS", handler: corsPreflight });

http.route({
  path: "/hints",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const hint_session_id = url.searchParams.get("hint_session_id");
    const user_id = url.searchParams.get("user_id");
    try {
      if (!user_id) {
        return jsonResponse(request, { error: "Falta user_id" }, 400);
      }
      if (hint_session_id) {
        const result = await ctx.runAction(api.hints.history, {
          hint_session_id,
          user_id,
        });
        return jsonResponse(request, result);
      }
      const result = await ctx.runAction(api.hints.listByUser, {
        user_id,
        alias: url.searchParams.get("alias") ?? undefined,
      });
      return jsonResponse(request, result);
    } catch (err) {
      const message =
        publicError(err, "Error al leer pistas");
      const status = /no es tuya/i.test(message)
        ? 403
        : /no encontrad/i.test(message)
          ? 404
          : 502;
      return jsonResponse(request, { error: message }, status);
    }
  }),
});

http.route({
  path: "/health",
  method: "GET",
  handler: httpAction(async (_, request) => {
    return jsonResponse(request, { status: "ok" });
  }),
});


http.route({ path: "/health", method: "OPTIONS", handler: corsPreflight });

export default http;

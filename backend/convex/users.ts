import { v } from "convex/values";
import { action } from "./_generated/server";
import { hashPassword, normalizeUsername, verifyPassword } from "./password";
import { createUser, getUserByUsername, toPublicUser } from "./supabase";

function validateCredentials(username: string, password: string) {
  const user = normalizeUsername(username);
  if (!user || user.length < 3) {
    throw new Error("username debe tener al menos 3 caracteres");
  }
  if (!/^[a-z0-9_-]+$/.test(user)) {
    throw new Error("username solo admite a-z, 0-9, _ y -");
  }
  if (password.length < 6) {
    throw new Error("password debe tener al menos 6 caracteres");
  }
  return user;
}

/** Registro: username (alias) + password */
export const create = action({
  args: {
    username: v.string(),
    password: v.string(),
    display_name: v.optional(v.string()),
    role: v.optional(v.union(v.literal("student"), v.literal("teacher"))),
  },
  handler: async (_ctx, { username, password, display_name, role }) => {
    const user = validateCredentials(username, password);
    const password_hash = await hashPassword(password);
    return createUser({
      username: user,
      password_hash,
      display_name: (display_name?.trim() || user),
      role: role ?? "student",
    });
  },
});

/** Login: username + password → datos públicos del usuario (sin hash) */
export const login = action({
  args: {
    username: v.string(),
    password: v.string(),
  },
  handler: async (_ctx, { username, password }) => {
    const user = normalizeUsername(username);
    if (!user || !password) {
      throw new Error("credenciales inválidas");
    }
    const row = await getUserByUsername(user);
    if (!row || row.password_hash === "invalid") {
      throw new Error("credenciales inválidas");
    }
    const ok = await verifyPassword(password, row.password_hash);
    if (!ok) {
      throw new Error("credenciales inválidas");
    }
    return toPublicUser(row);
  },
});

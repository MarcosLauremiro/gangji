import { eq } from "drizzle-orm";
import type { Context, MiddlewareHandler } from "hono";
import { jwtVerify, SignJWT } from "jose";
import { db } from "../db";
import { users } from "../db/schema";
import { env } from "../env";
import { fail } from "./errors";

const secret = new TextEncoder().encode(env.JWT_SECRET);
const ISSUER = "vira-api";

export type AuthVars = { Variables: { userId: string } };

/** Token de sessão de longa duração (o app guarda no aparelho). */
export async function issueToken(userId: string) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setIssuedAt()
    .setExpirationTime("365d")
    .sign(secret);
}

async function userIdFromHeader(c: Context): Promise<string | null> {
  const header = c.req.header("authorization");
  if (!header?.startsWith("Bearer ")) return null;
  try {
    const { payload } = await jwtVerify(header.slice(7), secret, { issuer: ISSUER });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Exige sessão válida e de um usuário que ainda existe. */
export const requireUser: MiddlewareHandler<AuthVars> = async (c, next) => {
  const userId = await userIdFromHeader(c);
  if (!userId) return fail(c, 401, "sem_sessao", "Sessão ausente ou expirada. Crie uma nova sessão.");
  const [user] = await db
    .update(users)
    .set({ lastSeenAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ id: users.id });
  if (!user) return fail(c, 401, "sem_sessao", "Essa conta não existe mais. Crie uma nova sessão.");
  c.set("userId", userId);
  await next();
};

/** Sessão opcional: se tiver token válido, preenche userId. */
export const optionalUser: MiddlewareHandler<{ Variables: { userId?: string } }> = async (c, next) => {
  const userId = await userIdFromHeader(c);
  if (userId) c.set("userId", userId);
  await next();
};

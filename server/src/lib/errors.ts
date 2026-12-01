import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

/**
 * Resposta de erro padrão: { error: código, message: texto pra pessoa }.
 * O app decide o que mostrar a partir do código.
 */
export function fail(c: Context, status: ContentfulStatusCode, error: string, message: string, extra?: object) {
  return c.json({ error, message, ...extra }, status);
}

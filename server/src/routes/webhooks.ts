import { Hono } from "hono";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "../env";
import { fail } from "../lib/errors";
import { syncPurchases, userExists } from "../lib/store";

export const webhookRoutes = new Hono();

/**
 * Aviso do RevenueCat a cada compra (configure no painel dele: Integrations > Webhooks,
 * com o cabeçalho Authorization igual a REVENUECAT_WEBHOOK_AUTH).
 * Não confia no conteúdo do aviso: só usa o id da pessoa e busca as compras direto no RevenueCat.
 */
webhookRoutes.post("/revenuecat", async (c) => {
  if (!env.REVENUECAT_WEBHOOK_AUTH) return fail(c, 404, "nao_encontrado", "Não encontrado.");
  const given = Buffer.from(c.req.header("authorization") ?? "");
  const expected = Buffer.from(env.REVENUECAT_WEBHOOK_AUTH);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return fail(c, 401, "sem_permissao", "Autorização inválida.");
  }
  const body = await c.req.json().catch(() => ({}));
  const userId = z.object({ event: z.object({ app_user_id: z.uuid() }) }).safeParse(body);
  // Evento de teste do painel, ou de alguém que não é usuário daqui: responde 200 pra não ficar reenviando
  if (!userId.success || !(await userExists(userId.data.event.app_user_id))) return c.json({ ok: true, ignored: true });
  const added = await syncPurchases(userId.data.event.app_user_id);
  return c.json({ ok: true, added });
});

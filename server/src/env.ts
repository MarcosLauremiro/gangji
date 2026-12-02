import { z } from "zod";

const schema = z.object({
  /** O Railway preenche sozinho quando você liga o Postgres ao serviço */
  DATABASE_URL: z.string().min(1, "DATABASE_URL é obrigatória"),
  /** Segredo pra assinar os tokens de sessão. Gere um texto aleatório longo. */
  JWT_SECRET: z.string().min(32, "JWT_SECRET precisa ter pelo menos 32 caracteres"),
  /** Token das rotas de administração (/v1/admin). Sem ele, essas rotas ficam desligadas. */
  ADMIN_TOKEN: z.string().min(24).optional(),
  /** Só pra testes: libera todos os baralhos pagos pra todo mundo */
  UNLOCK_ALL_DECKS: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
  /** Chave secreta do RevenueCat (sk_...): o servidor confere as compras da loja com ela */
  REVENUECAT_SECRET_KEY: z.string().min(10).optional(),
  /** Texto que o RevenueCat manda no cabeçalho Authorization do webhook */
  REVENUECAT_WEBHOOK_AUTH: z.string().min(16).optional(),
  PORT: z.coerce.number().default(3000),
  DB_POOL_SIZE: z.coerce.number().default(5),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Configuração inválida:");
  for (const issue of parsed.error.issues) console.error(` - ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}

export const env = parsed.data;

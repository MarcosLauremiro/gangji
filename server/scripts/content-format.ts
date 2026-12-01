import { z } from "zod";

// Mensagens de erro em português pra quem cuida da planilha
z.config(z.locales.ptBR());

/**
 * Formato dos arquivos de conteúdo.
 * A planilha de cartas deve ter exatamente estas colunas (na primeira linha):
 */
export const CARD_COLUMNS = [
  "codigo", // único e estável, ex.: basico-001 (não reaproveite códigos)
  "baralho", // id do baralho, ex.: basico
  "titulo",
  "texto",
  "tipo", // desafio | pergunta | votacao
  "intensidade", // leve | media | quente
  "pontos", // 1 a 10
  "doses", // 1 a 5, ou vazio se a carta não tem versão com bebida
  "status", // rascunho | revisada | aprovada  (só "aprovada" aparece no app)
  "credito", // opcional, ex.: @fulano (cartas da comunidade)
] as const;

const optionalInt = (min: number, max: number) =>
  z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .pipe(z.number().int().min(min).max(max).nullable());

export const cardRow = z.object({
  codigo: z.string().trim().regex(/^[a-z0-9-]+$/, "use só letras minúsculas, números e hífen"),
  baralho: z.string().trim().min(1),
  titulo: z.string().trim().min(1).max(60),
  texto: z.string().trim().min(1).max(280),
  tipo: z.enum(["desafio", "pergunta", "votacao"]),
  intensidade: z.enum(["leve", "media", "quente"]),
  pontos: z.string().trim().transform(Number).pipe(z.number().int().min(1).max(10)),
  doses: optionalInt(1, 5),
  status: z.enum(["rascunho", "revisada", "aprovada"]),
  credito: z
    .string()
    .trim()
    .transform((v) => v || null),
});

export const deckEntry = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1),
  description: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  audience: z.enum(["todos", "amigos", "casal", "quebra-gelo", "encontro"]),
  intensity: z.enum(["leve", "media", "quente"]),
  isFree: z.boolean(),
  priceCents: z.number().int().positive().nullable(),
  storeProductId: z.string().nullable(),
  status: z.enum(["rascunho", "em-breve", "publicado"]),
  notice: z.string().nullable(),
  sortOrder: z.number().int(),
});
export type DeckFile = z.infer<typeof deckEntry>;

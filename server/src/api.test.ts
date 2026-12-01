/**
 * Testes da API contra um Postgres de verdade.
 * Rode com: DATABASE_URL=... npm test   (o banco precisa ter o conteúdo: npm run content:sync)
 */
process.env.JWT_SECRET ??= "segredo-de-teste-com-mais-de-trinta-e-dois-caracteres";
process.env.ADMIN_TOKEN ??= "admin-token-de-teste-123456789";
process.env.UNLOCK_ALL_DECKS = "false";

import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

const { createApp } = await import("./app");
const { client, runMigrations } = await import("./db");
const app = createApp({ log: false });

type Json = Record<string, any>;
async function call(method: string, path: string, opts: { token?: string; body?: unknown; ip?: string } = {}) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  headers["x-forwarded-for"] = opts.ip ?? `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const res = await app.request(path, { method, headers, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const text = await res.text();
  return { status: res.status, json: (text ? JSON.parse(text) : {}) as Json };
}
const admin = { token: process.env.ADMIN_TOKEN };
const newUser = async () => (await call("POST", "/v1/auth/anonymous")).json as { token: string; user: { id: string } };

before(async () => {
  await runMigrations();
});
after(async () => {
  await client.end();
});

describe("básico", () => {
  test("health", async () => {
    const r = await call("GET", "/health");
    assert.equal(r.status, 200);
  });

  test("cria conta anônima com token", async () => {
    const r = await call("POST", "/v1/auth/anonymous");
    assert.equal(r.status, 201);
    assert.ok(r.json.token.length > 20);
    assert.equal(r.json.user.provider, "anon");
  });

  test("token inválido é recusado", async () => {
    const r = await call("GET", "/v1/me", { token: "lixo" });
    assert.equal(r.status, 401);
    assert.equal(r.json.error, "sem_sessao");
  });
});

describe("baralhos oficiais", () => {
  test("catálogo: 2 grátis liberados, pagos travados, contagem de cartas", async () => {
    const r = await call("GET", "/v1/decks");
    assert.equal(r.status, 200);
    const byId = Object.fromEntries(r.json.decks.map((d: Json) => [d.id, d]));
    assert.equal(byId.basico.unlocked, true);
    assert.equal(byId["nao-julgamos"].unlocked, true);
    assert.equal(byId.esquentando.unlocked, false);
    assert.equal(byId["quem-e-mais-provavel"].unlocked, true);
    assert.equal(byId["quem-e-mais-provavel"].cardCount, 40);
    assert.equal(byId.basico.cardCount, 46);
    assert.equal(byId["relacionamento-aberto"].status, "em-breve");
    assert.equal(byId["relacionamento-aberto"].unlocked, false);
  });

  test("cartas de votação vêm com o tipo certo", async () => {
    const r = await call("GET", "/v1/decks/quem-e-mais-provavel/cards");
    assert.equal(r.status, 200);
    assert.equal(r.json.cards.length, 40);
    assert.ok(r.json.cards.every((c: Json) => c.kind === "votacao"));
  });

  test("cartas de baralho grátis sem login", async () => {
    const r = await call("GET", "/v1/decks/basico/cards");
    assert.equal(r.status, 200);
    assert.equal(r.json.cards.length, 46);
  });

  test("baralho pago: sem login 401, sem compra 403, com compra 200", async () => {
    assert.equal((await call("GET", "/v1/decks/esquentando/cards")).status, 401);
    const u = await newUser();
    const locked = await call("GET", "/v1/decks/esquentando/cards", { token: u.token });
    assert.equal(locked.status, 403);
    assert.equal(locked.json.error, "baralho_bloqueado");
    assert.ok(locked.json.storeProductId);

    const grant = await call("POST", "/v1/admin/grants", { ...admin, body: { userId: u.user.id, product: "deck:esquentando" } });
    assert.equal(grant.status, 201);
    const open = await call("GET", "/v1/decks/esquentando/cards", { token: u.token });
    assert.equal(open.status, 200);
    assert.equal(open.json.cards.length, 23);

    const catalog = await call("GET", "/v1/decks", { token: u.token });
    assert.equal(catalog.json.decks.find((d: Json) => d.id === "esquentando").unlocked, true);
  });

  test("baralho em breve não entrega cartas", async () => {
    const r = await call("GET", "/v1/decks/na-mesa-do-bar/cards");
    assert.equal(r.status, 404);
  });
});

describe("baralho próprio", () => {
  test("1 grátis com até 25 cartas; o 2º exige compra", async () => {
    const u = await newUser();
    const me = await call("GET", "/v1/me", { token: u.token });
    assert.deepEqual(me.json.customDecks, { allowed: 1, used: 0, maxCardsPerDeck: 25 });

    const d = await call("POST", "/v1/me/decks", { token: u.token, body: { name: "Turma do churrasco", color: "#D7261E" } });
    assert.equal(d.status, 201);
    const deckId = d.json.deck.id;

    for (let i = 1; i <= 25; i++) {
      const c = await call("POST", `/v1/me/decks/${deckId}/cards`, {
        token: u.token,
        body: { title: `Carta ${i}`, text: `Desafio ${i}`, points: 3, doses: i % 2 ? 1 : null },
      });
      assert.equal(c.status, 201, `carta ${i}`);
    }
    const extra = await call("POST", `/v1/me/decks/${deckId}/cards`, { token: u.token, body: { title: "26", text: "não cabe" } });
    assert.equal(extra.status, 422);
    assert.equal(extra.json.error, "limite_de_cartas");

    const second = await call("POST", "/v1/me/decks", { token: u.token, body: { name: "Outro", color: "#1D4E9E" } });
    assert.equal(second.status, 402);
    assert.equal(second.json.error, "precisa_comprar_baralho");

    // Comprou um baralho extra → libera mais um
    await call("POST", "/v1/admin/grants", { ...admin, body: { userId: u.user.id, product: "custom-deck-slot" } });
    const third = await call("POST", "/v1/me/decks", { token: u.token, body: { name: "Outro", color: "#1D4E9E" } });
    assert.equal(third.status, 201);

    const list = await call("GET", "/v1/me/decks", { token: u.token });
    assert.equal(list.json.decks.length, 2);
    assert.equal(list.json.decks[0].cards.length, 25);
    assert.deepEqual(list.json.quota, { allowed: 2, used: 2, maxCardsPerDeck: 25 });
  });

  test("apagar baralho libera a vaga", async () => {
    const u = await newUser();
    const d = await call("POST", "/v1/me/decks", { token: u.token, body: { name: "Temp", color: "#17402E" } });
    assert.equal((await call("DELETE", `/v1/me/decks/${d.json.deck.id}`, { token: u.token })).status, 204);
    assert.equal((await call("POST", "/v1/me/decks", { token: u.token, body: { name: "Novo", color: "#17402E" } })).status, 201);
  });

  test("editar e apagar carta", async () => {
    const u = await newUser();
    const d = await call("POST", "/v1/me/decks", { token: u.token, body: { name: "Edição", color: "#17402E" } });
    const c = await call("POST", `/v1/me/decks/${d.json.deck.id}/cards`, { token: u.token, body: { title: "A", text: "B" } });
    assert.equal(c.json.card.points, 3);
    assert.equal(c.json.card.doses, null);
    const e = await call("PATCH", `/v1/me/decks/${d.json.deck.id}/cards/${c.json.card.id}`, {
      token: u.token,
      body: { text: "Novo texto", points: 5 },
    });
    assert.equal(e.json.card.text, "Novo texto");
    assert.equal(e.json.card.points, 5);
    assert.equal((await call("DELETE", `/v1/me/decks/${d.json.deck.id}/cards/${c.json.card.id}`, { token: u.token })).status, 204);
  });

  test("ninguém mexe no baralho dos outros", async () => {
    const dono = await newUser();
    const outro = await newUser();
    const d = await call("POST", "/v1/me/decks", { token: dono.token, body: { name: "Meu", color: "#D7261E" } });
    const id = d.json.deck.id;
    assert.equal((await call("PATCH", `/v1/me/decks/${id}`, { token: outro.token, body: { name: "Hack" } })).status, 404);
    assert.equal((await call("DELETE", `/v1/me/decks/${id}`, { token: outro.token })).status, 404);
    assert.equal((await call("POST", `/v1/me/decks/${id}/cards`, { token: outro.token, body: { title: "x", text: "y" } })).status, 404);
    assert.equal((await call("GET", "/v1/me/decks", { token: outro.token })).json.decks.length, 0);
  });

  test("validação com mensagem clara", async () => {
    const u = await newUser();
    const r = await call("POST", "/v1/me/decks", { token: u.token, body: { name: "", color: "vermelho" } });
    assert.equal(r.status, 422);
    assert.equal(r.json.error, "dados_invalidos");
    assert.equal(r.json.message, "Dê um nome pro baralho");
    assert.equal((await call("PATCH", "/v1/me/decks/nao-e-uuid", { token: u.token, body: {} })).status, 404);
  });

  test("criações simultâneas não furam o limite", async () => {
    const u = await newUser();
    const results = await Promise.all(
      Array.from({ length: 6 }, (_, i) => call("POST", "/v1/me/decks", { token: u.token, body: { name: `D${i}`, color: "#D7261E" } }))
    );
    assert.equal(results.filter((r) => r.status === 201).length, 1);
    assert.equal(results.filter((r) => r.status === 402).length, 5);
  });

  test("cartas simultâneas não passam de 25", async () => {
    const u = await newUser();
    const d = await call("POST", "/v1/me/decks", { token: u.token, body: { name: "Corrida", color: "#D7261E" } });
    const results = await Promise.all(
      Array.from({ length: 32 }, (_, i) =>
        call("POST", `/v1/me/decks/${d.json.deck.id}/cards`, { token: u.token, body: { title: `C${i}`, text: "t" } })
      )
    );
    assert.equal(results.filter((r) => r.status === 201).length, 25);
  });
});

describe("administração", () => {
  test("exige token", async () => {
    assert.equal((await call("GET", "/v1/admin/stats")).status, 401);
    assert.equal((await call("GET", "/v1/admin/stats", { token: "errado-errado-errado-errado-1" })).status, 401);
  });

  test("estatísticas", async () => {
    const r = await call("GET", "/v1/admin/stats", admin);
    assert.equal(r.status, 200);
    assert.ok(r.json.users.total > 0);
    assert.equal(r.json.content.approvedCards, 151);
  });
});

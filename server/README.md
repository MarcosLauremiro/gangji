# API do Vira!

Servidor dos baralhos, das cartas, dos usuários e dos baralhos próprios.
Node + Hono + Drizzle + Postgres, pensado pra rodar no Railway.

## O que ele faz

- **Conta anônima automática**: o app cria uma na primeira abertura (`POST /v1/auth/anonymous`) e guarda o token no aparelho. O login com Google/Apple entra depois, ligando essa mesma conta.
- **Catálogo e cartas**: `GET /v1/decks` e `GET /v1/decks/:id/cards`. Baralho pago só entrega as cartas pra quem comprou.
- **Baralho próprio**: 1 grátis com até 25 cartas; cada baralho extra comprado libera mais um (`/v1/me/decks`). O limite é garantido no banco, mesmo com várias requisições ao mesmo tempo.
- **Administração** (com `ADMIN_TOKEN`): `GET /v1/admin/stats` (usuários, ativos em 24 h e 7 dias, baralhos próprios, vendas) e `POST /v1/admin/grants` (dar um baralho ou uma vaga, pra testes e brindes).

## Colocar no Railway (plano grátis)

1. No Railway, **New Project → Deploy from GitHub repo** e escolha o repositório.
2. No serviço criado, **Settings → Source → Root Directory**: `/server`.
3. No projeto, **New → Database → PostgreSQL**.
4. No serviço da API, **Variables**:
   - `DATABASE_URL` = `${{Postgres.DATABASE_URL}}`
   - `JWT_SECRET` = um texto aleatório longo (`openssl rand -hex 32`)
   - `ADMIN_TOKEN` = outro texto aleatório (`openssl rand -hex 24`)
   - `UNLOCK_ALL_DECKS` = `true` enquanto testa no Expo Go (libera os baralhos pagos); `false` quando as compras estiverem prontas
5. **Settings → Networking → Generate Domain**. Esse é o endereço da API.
6. No app, crie o arquivo `.env` na raiz (ao lado do `app.json`):
   ```
   EXPO_PUBLIC_API_URL=https://seu-endereco.up.railway.app
   ```
   e reinicie o Expo com `npx expo start --go -c`.

A cada deploy, o Railway aplica as migrações do banco e sincroniza o conteúdo de `content/` (`railway.json` faz isso sozinho).

**Sobre o plano grátis:** são US$ 1 de uso por mês e os serviços dormem depois de alguns minutos parados. A primeira requisição depois disso demora alguns segundos (o app espera até 20 s e, se não der, usa o que tem salvo no celular). Se o crédito do mês acabar, o servidor para até o mês seguinte. Pra lançar, troque pelo plano Hobby.

## Conteúdo (cartas)

- `content/decks.json`: os baralhos (nome, cor, público, preço, se é grátis, status).
- `content/cards.csv`: as cartas, no formato da planilha de produção.

Fluxo:
1. O time escreve na planilha "Vira! — Produção de cartas".
2. Baixe a aba **Cartas** como CSV e salve por cima de `content/cards.csv`.
3. Rode `npm run content:bundle` (atualiza as cartas grátis que vão embutidas no app, pra funcionar offline).
4. Faça commit e push. O deploy no Railway sobe as cartas pro banco.

Só cartas com status `aprovada` aparecem no app. Uma linha com erro (título vazio, pontos fora de 1 a 10, baralho que não existe, código repetido) faz a importação parar sem gravar nada, dizendo a linha.

Pra subir o conteúdo na mão: `DATABASE_URL=<DATABASE_PUBLIC_URL do Railway> npm run content:sync`.

## Rodar no computador

```bash
cd server
npm install
cp .env.example .env   # e preencha
npm run content:sync   # cria as tabelas e sobe o conteúdo
npm run dev
```

Testes (precisa de um Postgres com o conteúdo): `npm test`.

Mudou o esquema (`src/db/schema.ts`)? Gere a migração com `npm run db:generate` e faça commit da pasta `drizzle/`.

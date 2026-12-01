# Vira!

Jogo de desafios, doses e verdades pra roda de amigos (18+). Feito com Expo e React Native.

## Como funciona

1. Escolha um baralho.
2. Adicione de 2 a 10 jogadores. A ordem da lista é a ordem das jogadas.
3. Defina quantas cartas (10, 20 ou o baralho todo) e se a partida é com bebida.
4. Na sua vez, cumpra o desafio da carta e ganhe os pontos. Se passar, fica sem pontos e, no modo com bebida, bebe as doses da carta.
5. No fim, o placar mostra quem levou a noite.

## Estrutura

```
app/                  Telas (Expo Router)
  index.tsx           Início e confirmação de 18+
  baralhos/
    index.tsx         Escolha do baralho
    [id]/jogadores.tsx
    [id]/index.tsx    Regras da partida
    [id]/jogo.tsx     Partida e placar
  meus-baralhos/       Criar e editar o baralho do grupo
components/           Botão, carta, ficha, cabeçalho, barra de cartas, compra
context/              Partida (GameContext) e conteúdo/servidor (ContentContext)
data/                 Conteúdo embutido (gerado pelo servidor: catálogo + baralhos grátis)
lib/                  API, armazenamento no aparelho, tipos
theme/                Cores e fontes do tema "Mesa de bar"
server/               API + banco (Railway). Veja server/README.md
```

## Rodando

```bash
npm install
cp .env.example .env   # coloque o endereço da API
npx expo start --go -c
```

Sem o `.env`, o app funciona só com os 2 baralhos grátis embutidos.

Depois de instalar dependências nativas novas, gere um development build (`npm run development-builds`).

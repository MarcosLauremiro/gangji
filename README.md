# Gangji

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
components/           Botão, carta, ficha, cabeçalho
context/              Estado da partida (GameContext) e login (AuthContext)
data/decks.ts         Baralhos e cartas
theme/                Cores e fontes do tema "Mesa de bar"
lib/supabase.ts       Cliente Supabase
```

## Rodando

```bash
npm install
npx expo start
```

Depois de instalar dependências nativas novas, gere um development build (`npm run development-builds`).

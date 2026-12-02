import { Pressable, ScrollView, Share, Text, View } from "react-native";
import Animated, { FadeInDown, useReducedMotion, ZoomIn } from "react-native-reanimated";
import type { Player } from "../context/GameContext";
import { colors, fonts } from "../theme";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { Mascot } from "./Mascot";
import { ScreenView } from "./ScreenView";

export interface PlayerStats {
  score: number;
  done: number;
  turns: number;
  /** Vezes que a roda escolheu essa pessoa nas votações */
  likely: number;
  /** Doses que a pessoa bebeu (passou a carta ou foi escolhida na votação, no modo com bebida) */
  drinks: number;
}

/** Título ganho numa votação: "Mais provável de casar primeiro: Bia" */
export interface VoteTitle {
  text: string;
  playerId: string;
}

type Award = { key: string; label: string; player: Player; detail: string; vote?: boolean };

/** "casar primeiro?" → "casar primeiro" */
const titleText = (text: string) => text.replace(/[?.!]+$/, "");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Quem lidera um número (só se for maior que zero e sem empate) */
function leader(players: Player[], value: (p: Player) => number): Player | null {
  const sorted = [...players].sort((a, b) => value(b) - value(a));
  const top = sorted[0];
  if (!top || value(top) <= 0) return null;
  if (sorted[1] && value(sorted[1]) === value(top)) return null;
  return top;
}

type GameOverProps = {
  players: Player[];
  stats: Record<string, PlayerStats>;
  titles: VoteTitle[];
  withDrinks: boolean;
  deckName: string;
  onPlayAgain: () => void;
  onChangeDeck: () => void;
};

/** Tela de fim de jogo: quem levou a noite, o placar e os prêmios. */
export function GameOver({ players, stats, titles, withDrinks, deckName, onPlayAgain, onChangeDeck }: GameOverProps) {
  const reduceMotion = useReducedMotion();
  const st = (p: Player) => stats[p.id];

  const ranked = [...players].sort((a, b) => st(b).score - st(a).score || st(b).likely - st(a).likely || st(b).done - st(a).done);
  const topScore = st(ranked[0]).score;
  const winners = ranked.filter((p) => st(p).score === topScore);
  const anyTurns = players.some((p) => st(p).turns > 0);

  let headline: string;
  let subline: string;
  if (topScore > 0 && winners.length === 1) {
    headline = `${winners[0].name} levou a noite`;
    subline = `${plural(topScore, "ponto", "pontos")} · cumpriu ${st(winners[0]).done} de ${st(winners[0]).turns}`;
  } else if (topScore > 0) {
    headline = `Empate entre ${winners.map((p) => p.name).join(" e ")}`;
    subline = `${plural(topScore, "ponto", "pontos")} cada. Vai ter que ter revanche.`;
  } else if (titles.length && !anyTurns) {
    headline = "A roda votou";
    subline = "Foi só votação dessa vez. Os veredictos estão aí embaixo.";
  } else {
    headline = "Ninguém pontuou";
    subline = "Todo mundo passou as cartas. Bora de novo?";
  }
  const champion = topScore > 0 && winners.length === 1 ? winners[0] : null;

  // Prêmios da noite: os números que chamam atenção + os títulos das votações
  const awards: Award[] = [];
  const brave = leader(players, (p) => st(p).done);
  if (brave) awards.push({ key: "coragem", label: "Mais coragem", player: brave, detail: `cumpriu ${plural(st(brave).done, "carta", "cartas")}` });
  const runner = leader(players, (p) => st(p).turns - st(p).done);
  if (runner) awards.push({ key: "fugiu", label: "Fugiu das cartas", player: runner, detail: `passou ${plural(st(runner).turns - st(runner).done, "vez", "vezes")}` });
  if (withDrinks) {
    const drinker = leader(players, (p) => st(p).drinks);
    if (drinker) awards.push({ key: "bebeu", label: "Mais bebeu", player: drinker, detail: plural(st(drinker).drinks, "dose", "doses") });
  }
  const nameOf = (id: string) => players.find((p) => p.id === id);
  titles.slice(0, 4).forEach((t, i) => {
    const p = nameOf(t.playerId);
    if (p) awards.push({ key: `voto-${i}`, label: `Mais provável de ${titleText(t.text)}`, player: p, detail: "a roda decidiu", vote: true });
  });

  const share = () => {
    const lines = [
      `${headline}!`,
      ...ranked.map((p, i) => `${i + 1}. ${p.name}: ${plural(st(p).score, "pt", "pts")}`),
      ...(awards.length ? ["", ...awards.map((a) => `${a.label}: ${a.player.name}`)] : []),
      "",
      `Jogamos o baralho ${deckName} no Vira!`,
    ];
    Share.share({ message: lines.join("\n") }).catch(() => {});
  };

  const enter = (i: number) => (reduceMotion ? undefined : FadeInDown.delay(120 + i * 70).duration(320));

  return (
    <ScreenView background={colors.rosa}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 20, paddingBottom: 20, flexGrow: 1, gap: 16 }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.preto }}>Fim de jogo · {deckName}</Text>

        {/* Quem levou a noite */}
        <View style={{ alignItems: "center", gap: 6 }}>
          <Animated.View entering={reduceMotion ? undefined : ZoomIn.springify().damping(12)}>
            <Mascot color={champion ? champion.color : colors.amarelo} face={champion ? "feliz" : "uau"} arms="cima" size={champion ? 84 : 70} rotate={-4} />
          </Animated.View>
          <Text
            style={{ fontFamily: fonts.display, fontSize: 36, lineHeight: 44, color: colors.preto, textAlign: "center" }}
            accessibilityRole="header"
          >
            {headline}
          </Text>
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.preto, textAlign: "center", opacity: 0.8 }}>
            {subline}
          </Text>
        </View>

        {/* Placar */}
        <View style={{ backgroundColor: colors.branco, borderRadius: 28, padding: 8 }}>
          {ranked.map((p, i) => {
            const s = st(p);
            const top = s.score === topScore && topScore > 0;
            const details = [
              s.turns ? `cumpriu ${s.done} de ${s.turns}` : null,
              withDrinks && s.drinks ? plural(s.drinks, "dose", "doses") : null,
              !withDrinks && s.likely ? `${s.likely} de mais provável` : null,
            ].filter(Boolean);
            return (
              <Animated.View
                key={p.id}
                entering={enter(i)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: 20,
                  backgroundColor: top ? colors.amarelo : "transparent",
                }}
              >
                <Text style={{ width: 22, fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.preto }}>{i + 1}</Text>
                <Chip color={p.color} label={p.name[0].toUpperCase()} size={40} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.preto }} numberOfLines={1}>
                    {p.name}
                  </Text>
                  {details.length ? (
                    <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.pretoSuave }}>{details.join(" · ")}</Text>
                  ) : null}
                </View>
                <Text style={{ fontFamily: fonts.display, fontSize: 26, lineHeight: 32, color: colors.preto }}>
                  {s.score}
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13 }}> pts</Text>
                </Text>
              </Animated.View>
            );
          })}
        </View>

        {/* Prêmios da noite */}
        {awards.length ? (
          <View style={{ gap: 10 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.preto }}>Prêmios da noite</Text>
            {awards.map((a, i) => (
              <Animated.View
                key={a.key}
                entering={enter(ranked.length + i)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  borderRadius: 22,
                  paddingVertical: 12,
                  paddingHorizontal: 14,
                  backgroundColor: a.vote ? colors.roxo : colors.preto,
                }}
              >
                <Chip color={a.player.color} label={a.player.name[0].toUpperCase()} size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 15, lineHeight: 20, color: colors.branco }}>{a.label}</Text>
                  <Text style={{ fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: colors.branco, opacity: 0.8 }}>
                    {a.player.name} · {a.detail}
                  </Text>
                </View>
              </Animated.View>
            ))}
          </View>
        ) : null}

        <View style={{ flex: 1, minHeight: 8 }} />
        <View style={{ gap: 10 }}>
          <Button label="Jogar de novo" size="lg" onPress={onPlayAgain} testID="jogar-de-novo" />
          <Button label="Compartilhar resultado" variant="branco" onPress={share} />
          <Pressable onPress={onChangeDeck} style={{ alignSelf: "center", padding: 10 }} accessibilityRole="button">
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.preto, textDecorationLine: "underline" }}>
              Trocar baralho
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </ScreenView>
  );
}

import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Button } from "../components/Button";
import { Header } from "../components/Header";
import { ScreenView } from "../components/ScreenView";
import { useContent } from "../context/ContentContext";
import { useT } from "../context/LanguageContext";
import { plural } from "../lib/i18n";
import { audienceLabel, customRouteId, MIX_DECK_ID } from "../lib/types";
import { colors, fonts, inkOn } from "../theme";
import { FIT_ONE } from "../lib/text";

type Option = { id: string; name: string; color: string; cardCount: number; group: boolean; who: string | null };

/** Escolha dos baralhos que entram na mistura. Começa com todos marcados. */
export default function MixScreen() {
  const router = useRouter();
  const { catalog, customDecks, mixSelection, setMixSelection } = useContent();
  const t = useT();

  // Tudo o que a pessoa tem e dá pra jogar: grátis, comprados e os do grupo com cartas
  const options: Option[] = [
    ...catalog
      .filter((d) => d.status === "publicado" && d.unlocked && d.cardCount > 0)
      .map((d) => ({ id: d.id, name: d.name, color: d.color, cardCount: d.cardCount, group: false, who: audienceLabel(d.audience) })),
    ...customDecks
      .filter((d) => d.cards.length > 0)
      .map((d) => ({ id: customRouteId(d.id), name: d.name, color: d.color, cardCount: d.cards.length, group: true, who: null })),
  ];

  const remembered = mixSelection.filter((id) => options.some((o) => o.id === id));
  const [chosen, setChosen] = useState<string[]>(remembered.length >= 2 ? remembered : options.map((o) => o.id));

  const toggle = (id: string) => setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allOn = chosen.length === options.length;
  const total = options.filter((o) => chosen.includes(o.id)).reduce((n, o) => n + o.cardCount, 0);
  const missing = Math.max(0, 2 - chosen.length);

  const start = () => {
    // Mantém a ordem da lista, pra mistura ficar estável
    setMixSelection(options.filter((o) => chosen.includes(o.id)).map((o) => o.id));
    router.push({ pathname: "/baralhos/[id]/jogadores", params: { id: MIX_DECK_ID } });
  };

  return (
    <ScreenView background={colors.lima}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 16 }}>
        <Header title={t("inicio.misturarTitulo")} subtitle={t("misturar.subtitulo")} backLabel={t("comum.baralhosVoltar")} ink={colors.preto} />

        <Pressable
          onPress={() => setChosen(allOn ? [] : options.map((o) => o.id))}
          accessibilityRole="button"
          hitSlop={8}
          style={{ alignSelf: "flex-end", paddingVertical: 4, marginBottom: 8 }}
        >
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 20, color: colors.preto, textDecorationLine: "underline" }}>
            {allOn ? t("misturar.desmarcarTodos") : t("misturar.marcarTodos")}
          </Text>
        </Pressable>

        <View style={{ gap: 10 }}>
          {options.map((o) => {
            const on = chosen.includes(o.id);
            const ink = inkOn(o.color);
            return (
              <Pressable
                key={o.id}
                onPress={() => toggle(o.id)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${o.name}, ${plural(t, o.cardCount, "comum.carta", "comum.cartas")}`}
                style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.98 : 1 }] })}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 14,
                    borderRadius: 24,
                    paddingHorizontal: 18,
                    paddingVertical: 16,
                    backgroundColor: on ? o.color : "rgba(17,17,17,0.08)",
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text {...FIT_ONE} style={{ fontFamily: fonts.display, fontSize: 21, lineHeight: 26, color: on ? ink : colors.preto }}>
                      {o.name}
                    </Text>
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19, color: on ? ink : colors.pretoSuave, opacity: 0.9 }}>
                      {plural(t, o.cardCount, "comum.carta", "comum.cartas")}{o.group ? ` · ${t("misturar.doGrupo")}` : ""}{o.who ? ` · ${o.who}` : ""}
                    </Text>
                  </View>
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      borderWidth: 2.5,
                      borderColor: on ? ink : colors.preto,
                      backgroundColor: on ? ink : "transparent",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {on ? <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 16, lineHeight: 20, color: o.color }}>✓</Text> : null}
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={{ paddingHorizontal: 22, paddingTop: 8, paddingBottom: 12 }}>
        <Button
          label={missing > 0 ? (missing === 2 ? t("misturar.marqueDois") : t("misturar.marqueMaisUm")) : t("misturar.misturar", { n: total })}
          size="lg"
          disabled={missing > 0}
          onPress={start}
          testID="misturar-continuar"
        />
      </View>
    </ScreenView>
  );
}

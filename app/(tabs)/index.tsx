import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, useWindowDimensions, View } from "react-native";
import { DeckCarousel } from "../../components/DeckCarousel";
import { TAB_BAR_SPACE } from "../../components/FloatingTabBar";
import { Mascot, MascotArms, MascotFace } from "../../components/Mascot";
import { PurchaseSheet } from "../../components/PurchaseSheet";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { hasApi } from "../../lib/api";
import { audienceLabel, DeckInfo, formatPrice } from "../../lib/types";
import { colors, fonts, inkOn } from "../../theme";

type Slide =
  | { kind: "deck"; key: string; deck: DeckInfo }
  | { kind: "grupo"; key: string; detail: string }
  | { kind: "mistura"; key: string; colors: string[] }
  | { kind: "em-breve"; key: string; names: string[] };

const POSES: { face: MascotFace; arms: MascotArms; rotate: number }[] = [
  { face: "feliz", arms: "cima", rotate: -8 },
  { face: "pisca", arms: "aceno", rotate: 7 },
  { face: "uau", arms: "cima", rotate: -5 },
  { face: "topa", arms: "aceno", rotate: 9 },
];

function Pill({ label, dark }: { label: string; dark?: boolean }) {
  return (
    <View
      style={{
        alignSelf: "flex-start",
        backgroundColor: dark ? colors.preto : "rgba(255,255,255,0.9)",
        borderRadius: 999,
        paddingHorizontal: 12,
        paddingVertical: 6,
      }}
    >
      <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, lineHeight: 17, color: dark ? colors.branco : colors.preto }}>{label}</Text>
    </View>
  );
}

/** Rótulo do "botão" no pé da carta. A carta inteira é o botão. */
function Action({ label, light }: { label: string; light?: boolean }) {
  return (
    <View
      style={{
        height: 54,
        borderRadius: 999,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: light ? colors.branco : colors.preto,
        marginTop: 18,
      }}
    >
      <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 17, lineHeight: 22, color: light ? colors.preto : colors.branco }}>{label}</Text>
    </View>
  );
}

/** O mascote tem altura de 1,6× a largura (cartinha + pernas) */
const MASCOT_RATIO = 1.6;

function SlideCard({ slide, index, compact }: { slide: Slide; index: number; compact: boolean }) {
  const pose = POSES[index % POSES.length];
  // Espaço livre no meio da carta: o mascote cabe nele, nunca passa por cima do texto
  const [space, setSpace] = useState(0);
  const color =
    slide.kind === "deck"
      ? slide.deck.color
      : slide.kind === "grupo"
        ? colors.preto
        : slide.kind === "mistura"
          ? colors.branco
          : "rgba(17,17,17,0.1)";
  const ink = slide.kind === "em-breve" ? colors.preto : inkOn(color);
  const mascotColor =
    slide.kind === "deck" ? colors.branco : slide.kind === "grupo" ? colors.lima : colors.amarelo;

  let pill: { label: string; dark?: boolean };
  const who = slide.kind === "deck" ? audienceLabel(slide.deck.audience) : null;
  let title: string;
  let text: string;
  let action: string | null;
  if (slide.kind === "deck") {
    const d = slide.deck;
    pill = d.unlocked ? { label: d.isFree ? `${d.cardCount} cartas · grátis` : `${d.cardCount} cartas` } : { label: formatPrice(d.priceCents), dark: true };
    title = d.name;
    text = d.unlocked ? d.description : `${d.description}. ${d.cardCount} cartas.`;
    action = d.unlocked ? "Jogar" : `Desbloquear por ${formatPrice(d.priceCents)}`;
  } else if (slide.kind === "mistura") {
    pill = { label: `${slide.colors.length} baralhos`, dark: true };
    title = "Misturar baralhos";
    text = "Junte os baralhos que você tem numa partida só.";
    action = "Escolher baralhos";
  } else if (slide.kind === "grupo") {
    pill = { label: slide.detail };
    title = "Do seu grupo";
    text = "Baralhos com as cartas que vocês mesmos escrevem.";
    action = "Ver baralhos do grupo";
  } else {
    pill = { label: `${slide.names.length} ${slide.names.length === 1 ? "baralho" : "baralhos"}`, dark: true };
    title = "Em breve";
    text = slide.names.join(", ");
    action = null;
  }

  return (
    <View style={{ flex: 1, borderRadius: 34, backgroundColor: color, padding: 22, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Pill {...pill} />
        {who ? <Pill label={who} /> : null}
      </View>
      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center", minHeight: 0, overflow: "hidden", marginVertical: 8 }}
        onLayout={(e) => setSpace(e.nativeEvent.layout.height)}
      >
        {space < 60 ? null : slide.kind === "mistura" ? (
          // Três cartinhas, nas cores de três baralhos da pessoa
          <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
            {slide.colors.slice(0, 3).map((c, i) => (
              <View key={i} style={{ marginHorizontal: compact ? -10 : -14, zIndex: i === 1 ? 2 : 1, marginBottom: i === 1 ? 12 : 0 }}>
                <Mascot
                  color={c}
                  face={(["pisca", "feliz", "uau"] as MascotFace[])[i]}
                  arms={i === 1 ? "cima" : "aceno"}
                  rotate={[-12, 0, 12][i]}
                  size={Math.min(compact ? 64 : 88, (space - 16) / MASCOT_RATIO)}
                />
              </View>
            ))}
          </View>
        ) : (
          <Mascot color={mascotColor} face={pose.face} arms={pose.arms} rotate={pose.rotate} size={Math.min(compact ? 92 : 132, space / MASCOT_RATIO)} />
        )}
      </View>
      <Text style={{ fontFamily: fonts.display, fontSize: compact ? 30 : 36, lineHeight: compact ? 37 : 44, color: ink }} numberOfLines={2}>
        {title}
      </Text>
      <Text
        style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: ink, opacity: 0.85, marginTop: 4 }}
        numberOfLines={compact ? 2 : 3}
      >
        {text}
      </Text>
      {action ? <Action label={action} light={slide.kind === "grupo"} /> : null}
    </View>
  );
}

/** Aba Jogar: escolha do baralho num carrossel infinito. */
export default function PlayTab() {
  const router = useRouter();
  const { height } = useWindowDimensions();
  const { catalog, customDecks, online } = useContent();
  const [buying, setBuying] = useState<DeckInfo | null>(null);

  const published = catalog.filter((d) => d.status === "publicado");
  // Liberados primeiro, depois os pagos
  const available = [...published.filter((d) => d.unlocked), ...published.filter((d) => !d.unlocked)];
  const soon = catalog.filter((d) => d.status === "em-breve");

  // Baralhos que dá pra misturar: liberados com cartas, mais os do grupo com cartas
  const mixable = [
    ...published.filter((d) => d.unlocked && d.cardCount > 0).map((d) => d.color),
    ...customDecks.filter((d) => d.cards.length > 0).map((d) => d.color),
  ];

  const slides: Slide[] = [
    ...available.map((deck): Slide => ({ kind: "deck", key: deck.id, deck })),
    ...(mixable.length >= 2 ? [{ kind: "mistura", key: "mistura", colors: mixable } as Slide] : []),
    {
      kind: "grupo",
      key: "grupo",
      detail: customDecks.length
        ? `${customDecks.length} ${customDecks.length === 1 ? "baralho" : "baralhos"}`
        : "Até 25 cartas suas",
    },
    ...(soon.length ? [{ kind: "em-breve", key: "em-breve", names: soon.map((d) => d.name) } as Slide] : []),
  ];

  const open = (s: Slide) => {
    if (s.kind === "deck") {
      if (s.deck.unlocked) router.push({ pathname: "/baralhos/[id]/jogadores", params: { id: s.deck.id } });
      else setBuying(s.deck);
    } else if (s.kind === "mistura") {
      router.push("/misturar");
    } else if (s.kind === "grupo") {
      router.navigate("/grupo");
    }
  };

  const labelOf = (s: Slide) => {
    if (s.kind === "deck")
      return [s.deck.name, s.deck.unlocked ? `${s.deck.cardCount} cartas` : formatPrice(s.deck.priceCents), audienceLabel(s.deck.audience)].filter(Boolean).join(". ");
    if (s.kind === "mistura") return `Misturar baralhos. ${s.colors.length} baralhos`;
    if (s.kind === "grupo") return `Do seu grupo. ${s.detail}`;
    return `Em breve: ${s.names.join(", ")}`;
  };

  // Telas baixas (iPhone SE) usam carta mais enxuta
  const compact = height < 720;

  return (
    <ScreenView background={colors.amarelo}>
      <View style={{ flex: 1, paddingTop: 10, paddingBottom: TAB_BAR_SPACE + 6 }}>
        <View style={{ paddingHorizontal: 22 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 44, lineHeight: 53, color: colors.preto }} accessibilityRole="header">
              Vira!
            </Text>
            <Mascot color={colors.rosa} face="pisca" size={36} rotate={10} />
          </View>
          <Text style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.preto, marginTop: 2 }}>
            Escolha o baralho
          </Text>
          {hasApi && !online ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 19, color: colors.pretoSuave, marginTop: 2 }}>
              Sem conexão: mostrando o que está salvo no celular.
            </Text>
          ) : null}
        </View>

        <View style={{ flex: 1, marginTop: 16 }}>
          <DeckCarousel
            items={slides}
            keyOf={(s) => s.key}
            labelOf={labelOf}
            onPressItem={open}
            renderItem={(s) => <SlideCard slide={s} index={slides.indexOf(s)} compact={compact} />}
          />
        </View>
      </View>

      <PurchaseSheet
        visible={buying !== null}
        onClose={() => setBuying(null)}
        title={buying?.name ?? ""}
        description={buying?.description ?? ""}
        detail={buying ? [`${buying.cardCount} cartas`, audienceLabel(buying.audience)].filter(Boolean).join(" · ") : undefined}
        color={buying?.color ?? colors.vermelho}
        priceCents={buying?.priceCents ?? null}
        storeProductId={buying?.storeProductId ?? null}
        onPurchased={() => buying && router.push({ pathname: "/baralhos/[id]/jogadores", params: { id: buying.id } })}
      />
    </ScreenView>
  );
}

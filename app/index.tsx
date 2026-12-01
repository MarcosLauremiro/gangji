import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Image, Linking, Text, View } from "react-native";
import { Button } from "../components/Button";
import { CardBack } from "../components/PlayingCard";
import { ScreenView } from "../components/ScreenView";
import { useGame } from "../context/GameContext";
import { colors, fonts } from "../theme";

const IDEA_FORM_URL = "https://tally.so/r/lbAQ1v";

/** Três versos de carta abertos em leque, saindo do pé da tela. */
function CardFan() {
  const fan = [
    { color: colors.azulejo, rotate: "-14deg", x: -70 },
    { color: "#5B2A6E", rotate: "12deg", x: 70 },
    { color: colors.lata, rotate: "-1deg", x: 0 },
  ];
  return (
    <View pointerEvents="none" style={{ height: 150, alignItems: "center" }}>
      {fan.map((c) => (
        <View
          key={c.color}
          style={{
            position: "absolute",
            top: 10,
            width: 120,
            height: 170,
            transform: [{ translateX: c.x }, { rotate: c.rotate }],
          }}
        >
          <CardBack color={c.color} small />
        </View>
      ))}
    </View>
  );
}

function AgeGate({ onConfirm }: { onConfirm: () => void }) {
  const [isMinor, setMinor] = useState(false);

  return (
    <View
      style={{
        backgroundColor: colors.louca,
        borderRadius: 22,
        padding: 22,
        gap: 14,
      }}
    >
      <Text style={{ fontFamily: fonts.slab, fontSize: 24, color: colors.tinta }}>Só para maiores de 18</Text>
      {isMinor ? (
        <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.tintaSuave }}>
          O Vira! tem desafios com bebida e conteúdo adulto, então ele fica fechado até você fazer 18.
        </Text>
      ) : (
        <>
          <Text style={{ fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.tintaSuave }}>
            O Vira! tem desafios com bebida alcoólica e conteúdo adulto. Beba com moderação e nunca dirija depois.
          </Text>
          <Button label="Tenho 18 anos ou mais" onPress={onConfirm} testID="confirmar-idade" />
          <Button label="Sou menor de idade" variant="contorno" onPress={() => setMinor(true)} />
        </>
      )}
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const { isAdultConfirmed, confirmAdult } = useGame();
  const version = Constants.expoConfig?.version ?? "";

  return (
    <ScreenView background={colors.mesa}>
      <View style={{ flex: 1, paddingHorizontal: 24 }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Image
            source={require("./assets/images/vira/wordmark.png")}
            style={{ width: 300, height: 150 }}
            resizeMode="contain"
            accessibilityLabel="Vira!"
          />
          <Text
            style={{
              fontFamily: fonts.bodyBold,
              fontSize: 18,
              color: colors.tinta,
              textAlign: "center",
              marginTop: 4,
              maxWidth: 280,
            }}
          >
            Desafios, doses e verdades pra roda de amigos.
          </Text>
        </View>

        {isAdultConfirmed ? (
          <View style={{ gap: 12 }}>
            <CardFan />
            <Button label="Jogar" size="lg" onPress={() => router.push("/baralhos")} testID="jogar" />
            <Button label="Mandar ideia de desafio" variant="contorno" onPress={() => Linking.openURL(IDEA_FORM_URL)} />
          </View>
        ) : (
          <AgeGate onConfirm={confirmAdult} />
        )}

        <Text
          style={{
            fontFamily: fonts.body,
            fontSize: 13,
            color: colors.tintaSuave,
            textAlign: "center",
            marginTop: 14,
            marginBottom: 10,
          }}
        >
          Versão beta {version}
        </Text>
      </View>
    </ScreenView>
  );
}

import { useRouter } from "expo-router";
import { useEffect } from "react";
import { Alert, Pressable, ScrollView, Share, Text, View } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { ScreenView } from "../../components/ScreenView";
import { useGame } from "../../context/GameContext";
import { useT } from "../../context/LanguageContext";
import { useRoom } from "../../context/RoomContext";
import { roomLink } from "../../lib/site";
import { colors, fonts } from "../../theme";

/** Sala de espera: quem criou mostra o QR Code; quem entrou espera a partida começar. */
export default function Lobby() {
  const router = useRouter();
  const t = useT();
  const { code, room, me, isHost, players, leaveRoom } = useRoom();
  const { setPlayers } = useGame();
  const hostName = players.find((p) => p.id === room?.host)?.name ?? "";
  const here = players.filter((p) => p.online);

  // A partida começou (ou a sala fechou): leva todo mundo pra tela certa
  useEffect(() => {
    if (!room) return;
    if (room.status === "playing" || room.status === "over") router.replace("/sala/jogo");
    if (room.status === "closed" && !isHost) {
      leaveRoom();
      Alert.alert(t("sala.fechada"));
      router.dismissTo("/");
    }
  }, [room?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sem sala (ex.: o app reabriu): volta pro começo
  useEffect(() => {
    if (!code) router.dismissTo("/");
  }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const leave = async () => {
    await leaveRoom();
    router.dismissTo("/");
  };

  const chooseCards = () => {
    if (!room?.deck) return;
    setPlayers(here.map(({ id, name, color }) => ({ id, name, color })));
    router.push({ pathname: "/baralhos/[id]", params: { id: room.deck.id } });
  };

  const invite = () => {
    if (!code) return;
    Share.share({ message: t("sala.convite", { link: roomLink(code), codigo: code }) }).catch(() => {});
  };

  return (
    <ScreenView background={colors.amarelo}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 24, flexGrow: 1 }}>
        <Pressable onPress={leave} accessibilityRole="button" hitSlop={12} style={{ alignSelf: "flex-start", paddingTop: 14, paddingBottom: 6 }} testID="sala-sair">
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.preto }}>‹ {t("sala.sair")}</Text>
        </Pressable>
        <Text style={{ fontFamily: fonts.display, fontSize: 34, lineHeight: 42, color: colors.preto, marginTop: 6 }} accessibilityRole="header">
          {t("sala.titulo", { codigo: code ?? "" })}
        </Text>
        {room?.deck ? (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.preto, opacity: 0.75, marginTop: 2 }}>{t("sala.baralho", { nome: room.deck.name })}</Text>
        ) : null}

        {isHost && code ? (
          <View style={{ alignItems: "center", marginTop: 18 }}>
            <View style={{ backgroundColor: colors.branco, padding: 18, borderRadius: 24, borderWidth: 3, borderColor: colors.preto }}>
              <QRCode value={roomLink(code)} size={200} color={colors.preto} backgroundColor={colors.branco} />
            </View>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, lineHeight: 21, color: colors.preto, textAlign: "center", marginTop: 14 }}>
              {t("sala.convide")}
            </Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.preto, opacity: 0.75, textAlign: "center", marginTop: 6 }}>
              {t("sala.ouCodigo")}
            </Text>
            <Text selectable style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 50, letterSpacing: 6, color: colors.preto, marginTop: 4 }} testID="sala-codigo">
              {code}
            </Text>
            <Pressable onPress={invite} accessibilityRole="button" hitSlop={8} style={{ padding: 6 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.preto, textDecorationLine: "underline" }}>{t("sala.compartilhar")}</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.preto, marginTop: 22, marginBottom: 6 }}>
          {t("sala.naSala")} · {here.length}
        </Text>
        {players.map((p) => (
          <View key={p.id} style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 8, opacity: p.online ? 1 : 0.45 }}>
            <Chip color={p.color} label={p.name[0].toUpperCase()} size={40} />
            <Text style={{ flex: 1, fontFamily: fonts.bodyBlack, fontSize: 18, color: colors.preto }} numberOfLines={1}>
              {p.name}
              {p.id === me ? ` (${t("sala.voce")})` : ""}
            </Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.preto, opacity: 0.7 }}>
              {!p.online ? t("sala.fora") : p.id === room?.host ? t("sala.dono") : ""}
            </Text>
          </View>
        ))}

        <View style={{ flex: 1, minHeight: 16 }} />
        {isHost ? (
          <Button
            label={here.length < 2 ? t("sala.faltaGente") : t("sala.continuar")}
            size="lg"
            disabled={here.length < 2 || !room?.deck}
            onPress={chooseCards}
            testID="sala-continuar"
          />
        ) : (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.preto, textAlign: "center" }} accessibilityLiveRegion="polite">
            {t("sala.esperando", { nome: hostName })}
          </Text>
        )}
      </ScrollView>
    </ScreenView>
  );
}

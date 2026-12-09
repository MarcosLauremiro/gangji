import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import * as IntentLauncher from "expo-intent-launcher";
import * as Sharing from "expo-sharing";
import { ComponentRef, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { useT } from "../context/LanguageContext";
import { colors, fonts } from "../theme";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { Mascot } from "./Mascot";

/** Id do app na Meta: sem ele o Instagram não aceita abrir direto no story (aí cai no menu de compartilhar) */
const META_APP_ID = process.env.EXPO_PUBLIC_META_APP_ID ?? "";

/** Tamanho da arte na tela; a imagem sai em 1080×1920 (formato do story) */
const W = 270;
const H = 480;

export type StoryRow = { id: string; name: string; color: string; score: number };

type Props = {
  visible: boolean;
  onClose: () => void;
  headline: string;
  subline: string;
  ranked: StoryRow[];
  champion: StoryRow | null;
  deckName: string;
  ptsLabel: (n: number) => string;
};

/** Manda a imagem pro story do Instagram; se não der (sem Instagram, sem id da Meta, iPhone), abre o menu de compartilhar */
async function shareImage(fileUri: string, dialogTitle: string): Promise<void> {
  if (Platform.OS === "android" && META_APP_ID) {
    try {
      const contentUri = await FileSystem.getContentUriAsync(fileUri);
      await IntentLauncher.startActivityAsync("com.instagram.share.ADD_TO_STORY", {
        data: contentUri,
        type: "image/jpeg",
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION: o Instagram pode ler a imagem
        packageName: "com.instagram.android",
        extra: { source_application: META_APP_ID },
      });
      return;
    } catch {
      // Instagram não instalado ou recusou: segue pro menu de compartilhar
    }
  }
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, { mimeType: "image/jpeg", dialogTitle, UTI: "public.jpeg" });
  }
}

/** Arte do story: foto da galera (ou o mascote), quem levou a noite e o pódio */
function StoryArt({ photo, headline, subline, ranked, champion, deckName, ptsLabel }: Omit<Props, "visible" | "onClose"> & { photo: string | null }) {
  const t = useT();
  const top = ranked.slice(0, 3);
  return (
    <View style={{ width: W, height: H, backgroundColor: colors.rosa, padding: 16, overflow: "hidden" }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 28, color: colors.preto }}>Vira!</Text>
        <View style={{ backgroundColor: colors.preto, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
          <Text allowFontScaling={false} style={{ fontFamily: fonts.bodyBold, fontSize: 9, lineHeight: 12, color: colors.branco }}>{t("story.fimDeJogo")}</Text>
        </View>
      </View>

      <View style={{ height: 196, alignItems: "center", justifyContent: "center", marginTop: 8 }}>
        {photo ? (
          <View
            style={{
              width: W - 44,
              backgroundColor: colors.branco,
              borderWidth: 3,
              borderColor: colors.preto,
              borderRadius: 14,
              padding: 6,
              paddingBottom: 18,
              transform: [{ rotate: "-3deg" }],
              shadowColor: colors.preto,
              shadowOpacity: 1,
              shadowRadius: 0,
              shadowOffset: { width: 5, height: 5 },
              elevation: 0,
            }}
          >
            <Image source={{ uri: photo }} style={{ width: "100%", height: 148, borderRadius: 8 }} resizeMode="cover" />
          </View>
        ) : (
          <Mascot color={champion ? champion.color : colors.amarelo} face={champion ? "feliz" : "uau"} arms="cima" size={110} rotate={-6} />
        )}
      </View>

      <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: 25, lineHeight: 30, color: colors.preto, textAlign: "center", marginTop: 6 }} numberOfLines={2}>
        {headline}
      </Text>
      <Text allowFontScaling={false} style={{ fontFamily: fonts.bodyBold, fontSize: 11, lineHeight: 15, color: colors.preto, textAlign: "center", opacity: 0.8 }} numberOfLines={2}>
        {subline}
      </Text>

      <View style={{ gap: 5, marginTop: 10 }}>
        {top.map((p, i) => (
          <View
            key={p.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: i === 0 ? colors.amarelo : colors.branco,
              borderWidth: 2,
              borderColor: colors.preto,
              borderRadius: 12,
              paddingHorizontal: 8,
              paddingVertical: 5,
            }}
          >
            <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: 14, lineHeight: 18, width: 14, color: colors.preto }}>{i + 1}</Text>
            <Chip color={p.color} label={p.name[0]?.toUpperCase() ?? "?"} size={20} />
            <Text allowFontScaling={false} style={{ flex: 1, fontFamily: fonts.bodyBlack, fontSize: 12, lineHeight: 16, color: colors.preto }} numberOfLines={1}>
              {p.name}
            </Text>
            <Text allowFontScaling={false} style={{ fontFamily: fonts.display, fontSize: 13, lineHeight: 17, color: colors.preto }}>{ptsLabel(p.score)}</Text>
          </View>
        ))}
      </View>

      <View style={{ position: "absolute", left: 16, right: 16, bottom: 12, alignItems: "center" }}>
        <Text allowFontScaling={false} style={{ fontFamily: fonts.bodyBold, fontSize: 9, lineHeight: 12, color: colors.preto, opacity: 0.85 }} numberOfLines={1}>
          {t("story.rodape", { nome: deckName })}
        </Text>
      </View>
    </View>
  );
}

/** Tela de montar o story do fim de jogo: escolhe a foto, vê a prévia e posta */
export function StoryShare(props: Props) {
  const { visible, onClose } = props;
  const t = useT();
  const insets = useSafeAreaInsets();
  const artRef = useRef<ComponentRef<typeof View>>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const pick = async (source: "camera" | "galeria") => {
    setMessage(null);
    try {
      if (source === "camera") {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setMessage(t("story.semCamera"));
          return;
        }
      }
      const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.85, allowsEditing: true, aspect: [4, 3] };
      const res = source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
      if (!res.canceled && res.assets[0]) setPhoto(res.assets[0].uri);
    } catch {
      setMessage(t("story.erroFoto"));
    }
  };

  const post = async () => {
    if (!artRef.current) return;
    setBusy(true);
    setMessage(null);
    try {
      const uri = await captureRef(artRef, { format: "jpg", quality: 0.92, width: 1080, height: 1920, result: "tmpfile" });
      await shareImage(uri, t("story.postar"));
    } catch {
      setMessage(t("story.erroPostar"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.preto, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20 }}>
          <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.branco }} accessibilityRole="header">
            {t("story.titulo")}
          </Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("compra.fechar")} style={{ padding: 8 }} testID="story-fechar">
            <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: colors.branco, textDecorationLine: "underline" }}>{t("compra.fechar")}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={{ alignItems: "center", paddingVertical: 14, gap: 14 }}>
          <View
            style={{ borderRadius: 18, overflow: "hidden", borderWidth: 3, borderColor: colors.branco }}
            accessible
            accessibilityLabel={t("story.previa")}
          >
            <View ref={artRef} collapsable={false}>
              <StoryArt {...props} photo={photo} />
            </View>
          </View>

          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.branco, opacity: 0.85, textAlign: "center", paddingHorizontal: 30 }}>
            {message ?? t("story.dica")}
          </Text>

          <View style={{ flexDirection: "row", gap: 10, paddingHorizontal: 20, alignSelf: "stretch" }}>
            <Button style={{ flex: 1 }} label={t("story.tirarFoto")} variant="branco" onPress={() => pick("camera")} testID="story-camera" />
            <Button style={{ flex: 1 }} label={t("story.galeria")} variant="contorno-claro" onPress={() => pick("galeria")} testID="story-galeria" />
          </View>
          {photo ? (
            <Pressable onPress={() => setPhoto(null)} accessibilityRole="button" style={{ padding: 6 }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.branco, textDecorationLine: "underline" }}>{t("story.semFoto")}</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        <View style={{ paddingHorizontal: 20 }}>
          <Button label={busy ? t("story.preparando") : t("story.postar")} size="lg" variant="branco" onPress={post} disabled={busy} testID="story-postar" />
          {busy ? <ActivityIndicator color={colors.branco} style={{ position: "absolute", right: 40, top: 20 }} /> : null}
        </View>
      </View>
    </Modal>
  );
}

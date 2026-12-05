import { useEffect, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useContent } from "../context/ContentContext";
import { useT } from "../context/LanguageContext";
import { formatPrice } from "../lib/types";
import { colors, fonts } from "../theme";
import { Button } from "./Button";
import { CardBack } from "./PlayingCard";

type PurchaseSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  description: string;
  /** Linha extra, ex.: "23 cartas" */
  detail?: string;
  color: string;
  /** Preço de referência, usado enquanto a loja não responde */
  priceCents: number | null;
  /** Id do produto na loja (Google Play / App Store) */
  storeProductId: string | null;
  /** Chamado depois que a compra foi confirmada e liberada */
  onPurchased?: () => void;
};

/** Painel de compra: compra única na loja, confirmada pelo servidor. */
export function PurchaseSheet({ visible, onClose, title, description, detail, color, priceCents, storeProductId, onPurchased }: PurchaseSheetProps) {
  const insets = useSafeAreaInsets();
  const t = useT();
  const { storeAvailable, priceOf, purchase } = useContent();
  const [price, setPrice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canBuy = storeAvailable && !!storeProductId;

  // Preço de verdade da loja (com imposto e moeda certos)
  useEffect(() => {
    if (!visible || !canBuy || !storeProductId) return;
    let alive = true;
    priceOf(storeProductId).then((p) => alive && setPrice(p));
    return () => {
      alive = false;
    };
  }, [visible, canBuy, storeProductId, priceOf]);

  const close = () => {
    if (busy) return;
    setError(null);
    onClose();
  };

  const buy = async () => {
    if (!storeProductId) return;
    setBusy(true);
    setError(null);
    const result = await purchase(storeProductId);
    setBusy(false);
    if (result.ok) {
      onClose();
      onPurchased?.();
    } else if (!result.cancelled) {
      setError(result.message);
    }
  };

  const shownPrice = price ?? formatPrice(priceCents);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <Pressable onPress={close} style={{ flex: 1, backgroundColor: "rgba(26,20,16,0.45)" }} accessibilityLabel={t("compra.fechar")} />
      <View
        style={{
          backgroundColor: colors.louca,
          borderTopLeftRadius: 28,
          borderTopRightRadius: 28,
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: insets.bottom + 20,
          gap: 14,
        }}
      >
        <View style={{ flexDirection: "row", gap: 18, alignItems: "center" }}>
          <View style={{ width: 64, height: 88 }}>
            <CardBack color={color} small />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.display, fontSize: 24, lineHeight: 29, color: colors.tinta }}>{title}</Text>
            <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tintaSuave, marginTop: 4 }}>{description}</Text>
            {detail ? <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 14, lineHeight: 19, color, marginTop: 6 }}>{detail}</Text> : null}
          </View>
        </View>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta }}>
          {t("compra.explicacao")}
        </Text>
        <Button
          label={busy ? t("compra.confirmando") : t("compra.comprarPor", { preco: shownPrice })}
          size="lg"
          onPress={buy}
          disabled={!canBuy || busy}
          testID="comprar"
        />
        {error ? (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, lineHeight: 20, color: colors.vermelho, textAlign: "center" }} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : !canBuy ? (
          <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, lineHeight: 18, color: colors.tintaSuave, textAlign: "center" }}>
            {t("compra.soNaLoja")}
          </Text>
        ) : null}
        <Button label={t("compra.agoraNao")} variant="contorno" onPress={close} disabled={busy} />
      </View>
    </Modal>
  );
}

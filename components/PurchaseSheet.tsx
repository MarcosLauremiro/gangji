import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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
  priceCents: number | null;
};

/**
 * Painel de compra de baralho. A compra de verdade entra junto com a loja
 * (precisa da versão instalada pela App Store / Google Play).
 */
export function PurchaseSheet({ visible, onClose, title, description, detail, color, priceCents }: PurchaseSheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(26,20,16,0.45)" }} accessibilityLabel="Fechar" />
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
            {detail ? <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 14, color, marginTop: 6 }}>{detail}</Text> : null}
          </View>
        </View>
        <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta }}>
          Compra única, sem assinatura. É seu pra sempre, em qualquer celular com a mesma conta da loja.
        </Text>
        <Button label={`Comprar por ${formatPrice(priceCents)}`} size="lg" onPress={() => {}} disabled />
        <Text style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: colors.tintaSuave, textAlign: "center" }}>
          As compras vão funcionar na versão das lojas.
        </Text>
        <Button label="Agora não" variant="contorno" onPress={onClose} />
      </View>
    </Modal>
  );
}

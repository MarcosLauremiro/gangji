import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "../../components/Button";
import { ColorPicker } from "../../components/ColorPicker";
import { Header } from "../../components/Header";
import { ScreenView } from "../../components/ScreenView";
import { useContent } from "../../context/ContentContext";
import { customRouteId, GameCard } from "../../lib/types";
import { colors, fonts } from "../../theme";

const POINT_OPTIONS = [1, 2, 3, 4, 5];
const DOSE_OPTIONS: (number | null)[] = [null, 1, 2, 3];

const inputStyle = {
  backgroundColor: "#FFFFFF",
  borderRadius: 14,
  paddingHorizontal: 16,
  fontFamily: fonts.bodyBold,
  fontSize: 17,
  color: colors.tinta,
} as const;

function Choice<T>({
  options,
  value,
  onChange,
  label,
  render,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  render: (v: T) => string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", gap: 8 }}>
      {options.map((o) => {
        const selected = o === value;
        return (
          <Pressable
            key={String(o)}
            onPress={() => onChange(o)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={{
              minWidth: 44,
              height: 40,
              paddingHorizontal: 12,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selected ? colors.tinta : "rgba(26,20,16,0.08)",
            }}
          >
            <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 15, color: selected ? colors.louca : colors.tinta }}>{render(o)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Formulário de carta: escrever nova ou editar existente. */
function CardComposer({
  initial,
  accent,
  onSave,
  onCancel,
}: {
  initial?: GameCard;
  accent: string;
  onSave: (card: { title: string; text: string; points: number; doses: number | null }) => Promise<string | null>;
  onCancel?: () => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [points, setPoints] = useState(initial?.points ?? 3);
  const [doses, setDoses] = useState<number | null>(initial ? initial.doses : 1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!title.trim() || !text.trim()) {
      setError("Preencha o título e o desafio.");
      return;
    }
    setSaving(true);
    const err = await onSave({ title: title.trim(), text: text.trim(), points, doses });
    setSaving(false);
    if (err) setError(err);
    else if (!initial) {
      setTitle("");
      setText("");
      setError(null);
    }
  };

  return (
    <View style={{ backgroundColor: colors.louca, borderRadius: 22, padding: 18, gap: 12, borderTopWidth: 6, borderTopColor: accent }}>
      <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.tinta }}>{initial ? "Editar carta" : "Nova carta"}</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="Título, ex.: Rei do karaokê"
        placeholderTextColor={colors.tintaSuave}
        maxLength={60}
        accessibilityLabel="Título da carta"
        style={{ ...inputStyle, height: 50 }}
      />
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder="O desafio ou a pergunta"
        placeholderTextColor={colors.tintaSuave}
        maxLength={280}
        multiline
        accessibilityLabel="Texto da carta"
        style={{ ...inputStyle, minHeight: 96, paddingTop: 14, paddingBottom: 14, textAlignVertical: "top" }}
      />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.tintaSuave }}>Pontos se cumprir</Text>
      <Choice options={POINT_OPTIONS} value={points} onChange={setPoints} label="Pontos" render={(v) => String(v)} />
      <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.tintaSuave }}>Doses se passar (modo com bebida)</Text>
      <Choice options={DOSE_OPTIONS} value={doses} onChange={setDoses} label="Doses" render={(v) => (v === null ? "Sem" : String(v))} />
      {error ? <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.lata }}>{error}</Text> : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {onCancel ? <Button style={{ flex: 1 }} label="Cancelar" variant="contorno" onPress={onCancel} /> : null}
        <Button style={{ flex: 1 }} label={saving ? "Salvando…" : initial ? "Salvar" : "Adicionar"} onPress={save} disabled={saving} testID="salvar-carta" />
      </View>
    </View>
  );
}

export default function CustomDeckEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { customDecks, quota, addCard, updateCard, deleteCard, updateDeck, deleteDeck } = useContent();
  const deck = customDecks.find((d) => d.id === id);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDeck, setEditingDeck] = useState(false);
  const [deckName, setDeckName] = useState(deck?.name ?? "");
  const [deckColor, setDeckColor] = useState(deck?.color ?? colors.lata);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  if (!deck) return <Redirect href="/" />;

  const full = deck.cards.length >= quota.maxCardsPerDeck;

  const saveDeck = async () => {
    const r = await updateDeck(deck.id, { name: deckName.trim() || deck.name, color: deckColor });
    if (r.ok) setEditingDeck(false);
    else setMessage(r.message);
  };

  const removeDeck = async () => {
    const r = await deleteDeck(deck.id);
    if (r.ok) router.replace("/grupo");
    else setMessage(r.message);
  };

  return (
    <ScreenView background={colors.mesa}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
          <Header title={deck.name} subtitle={`${deck.cards.length} de ${quota.maxCardsPerDeck} cartas`} backLabel="Baralhos" />

          <Button
            label="Jogar com este baralho"
            size="lg"
            disabled={deck.cards.length === 0}
            onPress={() => router.push({ pathname: "/baralhos/[id]/jogadores", params: { id: customRouteId(deck.id) } })}
            testID="jogar-proprio"
          />
          {deck.cards.length === 0 ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 15, color: colors.tinta, marginTop: 8 }}>
              Escreva pelo menos uma carta pra começar.
            </Text>
          ) : null}

          {message ? <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.lata, marginTop: 12 }}>{message}</Text> : null}

          <View style={{ marginTop: 24 }}>
            {full ? (
              <View style={{ backgroundColor: colors.louca, borderRadius: 22, padding: 18 }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.tinta }}>Baralho cheio</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta, marginTop: 6 }}>
                  Cada baralho do grupo tem até {quota.maxCardsPerDeck} cartas. Pra escrever mais, crie um baralho extra.
                </Text>
              </View>
            ) : editingId ? null : (
              <CardComposer
                accent={deck.color}
                onSave={async (card) => {
                  const r = await addCard(deck.id, card);
                  return r.ok ? null : r.message;
                }}
              />
            )}
          </View>

          <Text style={{ fontFamily: fonts.display, fontSize: 22, color: colors.tinta, marginTop: 28, marginBottom: 6 }}>Cartas</Text>
          {deck.cards.length === 0 ? (
            <Text style={{ fontFamily: fonts.body, fontSize: 15, color: colors.tintaSuave }}>Nenhuma carta ainda.</Text>
          ) : null}

          {deck.cards.map((card, i) =>
            editingId === card.id ? (
              <View key={card.id} style={{ marginVertical: 8 }}>
                <CardComposer
                  initial={card}
                  accent={deck.color}
                  onCancel={() => setEditingId(null)}
                  onSave={async (data) => {
                    const r = await updateCard(deck.id, card.id, data);
                    if (r.ok) setEditingId(null);
                    return r.ok ? null : r.message;
                  }}
                />
              </View>
            ) : (
              <View
                key={card.id}
                style={{ paddingVertical: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: "rgba(26,20,16,0.15)", gap: 4 }}
              >
                <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.tinta }}>{card.title}</Text>
                <Text style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21, color: colors.tinta }}>{card.text}</Text>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 16, marginTop: 4 }}>
                  <Text style={{ fontFamily: fonts.bodyBlack, fontSize: 13, color: deck.color, flex: 1 }}>
                    {card.points} pts{card.doses ? ` · ${card.doses} ${card.doses === 1 ? "dose" : "doses"}` : ""}
                  </Text>
                  <Pressable onPress={() => setEditingId(card.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Editar ${card.title}`}>
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.tinta, textDecorationLine: "underline" }}>Editar</Text>
                  </Pressable>
                  <Pressable
                    onPress={async () => {
                      const r = await deleteCard(deck.id, card.id);
                      if (!r.ok) setMessage(r.message);
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Apagar ${card.title}`}
                  >
                    <Text style={{ fontFamily: fonts.bodyBold, fontSize: 14, color: colors.lata, textDecorationLine: "underline" }}>Apagar</Text>
                  </Pressable>
                </View>
              </View>
            )
          )}

          {/* Nome, cor e exclusão do baralho */}
          <View style={{ marginTop: 32, gap: 12 }}>
            {editingDeck ? (
              <View style={{ backgroundColor: colors.louca, borderRadius: 22, padding: 18, gap: 12 }}>
                <Text style={{ fontFamily: fonts.display, fontSize: 20, color: colors.tinta }}>Nome e cor</Text>
                <TextInput
                  value={deckName}
                  onChangeText={setDeckName}
                  maxLength={40}
                  accessibilityLabel="Nome do baralho"
                  style={{ ...inputStyle, height: 50 }}
                />
                <ColorPicker value={deckColor} onChange={setDeckColor} />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button style={{ flex: 1 }} label="Cancelar" variant="contorno" onPress={() => setEditingDeck(false)} />
                  <Button style={{ flex: 1 }} label="Salvar" onPress={saveDeck} />
                </View>
              </View>
            ) : (
              <Button label="Mudar nome ou cor" variant="contorno" onPress={() => setEditingDeck(true)} />
            )}

            {confirmDelete ? (
              <View style={{ backgroundColor: colors.louca, borderRadius: 22, padding: 18, gap: 12 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, lineHeight: 22, color: colors.tinta }}>
                  Apagar “{deck.name}” e as {deck.cards.length} cartas? Não dá pra desfazer.
                </Text>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Button style={{ flex: 1 }} label="Manter" variant="contorno" onPress={() => setConfirmDelete(false)} />
                  <Button style={{ flex: 1 }} label="Apagar" onPress={removeDeck} />
                </View>
              </View>
            ) : (
              <Pressable onPress={() => setConfirmDelete(true)} style={{ alignSelf: "center", padding: 10 }} accessibilityRole="button">
                <Text style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: colors.lata, textDecorationLine: "underline" }}>Apagar baralho</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenView>
  );
}

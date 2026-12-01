import type { AudioPlayer } from "expo-audio";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef } from "react";
import { Platform } from "react-native";

const CARD_SOUND = require("../app/assets/sounds/carta.mp3");

/**
 * Som de carta deslizando + vibração leve.
 * O som respeita a chave de silencioso do iPhone e não pausa a música da festa.
 * O player é criado só no aparelho (dentro do efeito), nunca na pré-renderização da web.
 */
export function useCardFeedback(soundEnabled: boolean) {
  const playerRef = useRef<AudioPlayer | null>(null);

  useEffect(() => {
    let player: AudioPlayer | null = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- carregado só no aparelho, fora da pré-renderização web
      const { createAudioPlayer, setAudioModeAsync } = require("expo-audio") as typeof import("expo-audio");
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }).catch(() => {});
      player = createAudioPlayer(CARD_SOUND);
      playerRef.current = player;
    } catch {
      // Sem áudio disponível: o jogo segue sem som
    }
    return () => {
      player?.remove();
      playerRef.current = null;
    };
  }, []);

  return useCallback(() => {
    const player = playerRef.current;
    if (soundEnabled && player) {
      try {
        player.seekTo(0);
        player.play();
      } catch {
        // Som é só enfeite: se falhar, o jogo segue
      }
    }
    if (Platform.OS !== "web") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
  }, [soundEnabled]);
}

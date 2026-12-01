import type { AudioPlayer } from "expo-audio";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { useGame } from "../context/GameContext";

const MUSIC = require("../app/assets/sounds/musica.mp3");
/** Bem baixinha: é clima, não trilha principal */
const MUSIC_VOLUME = 0.12;

/**
 * Música de fundo em loop. Começa depois da confirmação de 18+,
 * pausa quando o app vai pro fundo e respeita o modo silencioso do iPhone.
 * Não desenha nada na tela.
 */
export function BackgroundMusic() {
  const { settings, isAdultConfirmed } = useGame();
  const playerRef = useRef<AudioPlayer | null>(null);
  const shouldPlay = settings.music && isAdultConfirmed;
  const shouldPlayRef = useRef(shouldPlay);

  // Cria o player uma vez, só no aparelho (nunca na pré-renderização da web)
  useEffect(() => {
    let player: AudioPlayer | null = null;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- carregado só no aparelho, fora da pré-renderização web
      const { createAudioPlayer, setAudioModeAsync } = require("expo-audio") as typeof import("expo-audio");
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers" }).catch(() => {});
      player = createAudioPlayer(MUSIC);
      player.loop = true;
      player.volume = MUSIC_VOLUME;
      playerRef.current = player;
    } catch {
      // Sem áudio disponível: segue sem música
    }

    const sub = AppState.addEventListener("change", (state) => {
      const p = playerRef.current;
      if (!p) return;
      if (state === "active" && shouldPlayRef.current) p.play();
      else if (state !== "active") p.pause();
    });

    return () => {
      sub.remove();
      player?.remove();
      playerRef.current = null;
    };
  }, []);

  // Liga e desliga conforme a configuração
  useEffect(() => {
    shouldPlayRef.current = shouldPlay;
    const p = playerRef.current;
    if (!p) return;
    try {
      if (shouldPlay) p.play();
      else p.pause();
    } catch {
      // ignora: música é opcional
    }
  }, [shouldPlay]);

  return null;
}

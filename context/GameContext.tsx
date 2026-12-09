import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { readJson, writeJson } from "../lib/storage";

export interface Player {
  id: string;
  name: string;
  color: string;
}

export interface GameSettings {
  withDrinks: boolean;
  /** Cartas por jogador: todo mundo recebe a mesma quantidade (as votações vêm por fora) */
  perPlayer: number;
  /** Som de carta ao passar a vez */
  sound: boolean;
  /** Misturar cartas de votação no baralho escolhido */
  mixVotes: boolean;
  /** Música de fundo, bem baixinha */
  music: boolean;
}

interface GameContextValue {
  /** Já leu o que guardou no aparelho (boas-vindas vistas etc.) */
  hydrated: boolean;
  /** Passou pelas boas-vindas e confirmou ter 18 anos ou mais (fica salvo no aparelho) */
  isAdultConfirmed: boolean;
  confirmAdult: () => void;
  players: Player[];
  setPlayers: (players: Player[]) => void;
  settings: GameSettings;
  setSettings: (settings: GameSettings) => void;
}

const GameContext = createContext<GameContextValue | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [isAdultConfirmed, setAdultConfirmed] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    readJson<boolean>("boas-vindas-ok").then((ok) => {
      setAdultConfirmed(!!ok);
      setHydrated(true);
    });
  }, []);
  const [players, setPlayers] = useState<Player[]>([]);
  const [settings, setSettings] = useState<GameSettings>({ withDrinks: true, perPlayer: 5, sound: true, music: true, mixVotes: false });

  const value = useMemo(
    () => ({
      hydrated,
      isAdultConfirmed,
      confirmAdult: () => {
        setAdultConfirmed(true);
        writeJson("boas-vindas-ok", true);
      },
      players,
      setPlayers,
      settings,
      setSettings,
    }),
    [hydrated, isAdultConfirmed, players, settings]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame precisa estar dentro de <GameProvider>");
  return ctx;
}

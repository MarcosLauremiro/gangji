import { createContext, ReactNode, useContext, useMemo, useState } from "react";

export interface Player {
  id: string;
  name: string;
  color: string;
}

export type RoundCount = 10 | 20 | "all";

export interface GameSettings {
  withDrinks: boolean;
  rounds: RoundCount;
  /** Som de carta ao passar a vez */
  sound: boolean;
  /** Música de fundo, bem baixinha */
  music: boolean;
}

interface GameContextValue {
  /** Confirmação de maioridade, válida enquanto o app estiver aberto */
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
  const [players, setPlayers] = useState<Player[]>([]);
  const [settings, setSettings] = useState<GameSettings>({ withDrinks: true, rounds: 20, sound: true, music: true });

  const value = useMemo(
    () => ({
      isAdultConfirmed,
      confirmAdult: () => setAdultConfirmed(true),
      players,
      setPlayers,
      settings,
      setSettings,
    }),
    [isAdultConfirmed, players, settings]
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame() {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error("useGame precisa estar dentro de <GameProvider>");
  return ctx;
}

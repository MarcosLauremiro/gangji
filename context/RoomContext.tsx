/**
 * Sala pra jogar em vários celulares (Firebase Realtime Database).
 *
 * Quem cria a sala é o "dono": embaralha as cartas e aplica as jogadas de todo mundo.
 * Os outros celulares só mandam o que fizeram (cumpriu, passou, votou) e mostram o que o dono gravou.
 * Assim ninguém precisa comprar o baralho: as cartas vão do celular do dono pra sala.
 */
import {
  child,
  DatabaseReference,
  get,
  onChildAdded,
  onDisconnect,
  onValue,
  push,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from "firebase/database";
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { connect, hasFirebase } from "../lib/firebase";
import { emptyStats } from "../lib/game";
import { Action, clean, normalizeRoom, processAction, Room, RoomGame } from "../lib/room";
import { GameCard } from "../lib/types";
import { CHIP_COLORS } from "../theme";
import type { Player } from "./GameContext";

export const MAX_ROOM_PLAYERS = 10;
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type RoomError = "sem_firebase" | "offline" | "nao_existe" | "ja_comecou" | "cheia" | "nome_repetido" | "erro";

interface RoomValue {
  /** Firebase configurado neste app */
  available: boolean;
  code: string | null;
  room: Room | null;
  me: string | null;
  isHost: boolean;
  /** Jogadores na ordem em que entraram */
  players: (Player & { online: boolean })[];
  createRoom: (name: string) => Promise<{ ok: true; code: string } | { ok: false; error: RoomError }>;
  joinRoom: (code: string, name: string) => Promise<{ ok: true } | { ok: false; error: RoomError }>;
  leaveRoom: () => Promise<void>;
  setDeck: (deck: { id: string; name: string; color: string }) => Promise<void>;
  startGame: (cards: GameCard[], withDrinks: boolean) => Promise<void>;
  decide: (completed: boolean) => Promise<void>;
  vote: (chosenId: string) => Promise<void>;
  endGame: () => Promise<void>;
  backToLobby: () => Promise<void>;
}

const RoomContext = createContext<RoomValue | null>(null);

const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
export const normalizeCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

export function RoomProvider({ children }: { children: ReactNode }) {
  const [code, setCode] = useState<string | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [me, setMe] = useState<string | null>(null);
  const roomRef = useRef<DatabaseReference | null>(null);
  const latest = useRef<Room | null>(null);
  const isHost = !!room && !!me && room.host === me;

  // Acompanha a sala e mantém "online" certo enquanto o app está conectado
  useEffect(() => {
    if (!code) return;
    let unsubs: (() => void)[] = [];
    let alive = true;
    (async () => {
      const { uid, db } = await connect();
      if (!alive) return;
      const r = ref(db, `rooms/${code}`);
      roomRef.current = r;
      unsubs.push(
        onValue(r, (snap) => {
          const value = normalizeRoom(snap.val());
          latest.current = value;
          setRoom(value);
        })
      );
      unsubs.push(
        onValue(ref(db, ".info/connected"), async (snap) => {
          if (snap.val() !== true) return;
          const mine = ref(db, `rooms/${code}/players/${uid}/online`);
          try {
            await onDisconnect(mine).set(false);
            if ((await get(ref(db, `rooms/${code}/players/${uid}`))).exists()) await set(mine, true);
          } catch {
            // Saiu da sala ou sem permissão: nada a fazer
          }
        })
      );
    })().catch(() => {});
    return () => {
      alive = false;
      unsubs.forEach((u) => u());
      unsubs = [];
    };
  }, [code]);

  // ---- O dono aplica as jogadas, uma de cada vez ----
  useEffect(() => {
    if (!code || !isHost || !roomRef.current) return;
    const actionsRef = child(roomRef.current, "actions");
    let queue = Promise.resolve();
    const unsub = onChildAdded(actionsRef, (snap) => {
      const action = snap.val() as Action;
      queue = queue
        .then(async () => {
          await remove(snap.ref);
          const current = latest.current;
          const g = current?.game;
          if (!current || current.status !== "playing" || !g || action.index !== g.index) return;
          const result = processAction(current, action);
          if (!result) return;
          const { status, game: next } = result;
          latest.current = { ...current, status, game: next };
          await update(roomRef.current as DatabaseReference, clean({ status, game: next }));
        })
        .catch(() => {});
    });
    return unsub;
  }, [code, isHost]);

  const players = useMemo(
    () =>
      Object.entries(room?.players ?? {})
        .sort(([, a], [, b]) => a.joinedAt - b.joinedAt)
        .map(([id, p]) => ({ id, name: p.name, color: p.color, online: p.online !== false })),
    [room?.players]
  );

  const createRoom = useCallback(async (name: string) => {
    try {
      const { uid, db } = await connect();
      for (let attempt = 0; attempt < 5; attempt++) {
        const c = newCode();
        const r = ref(db, `rooms/${c}`);
        if ((await get(r)).exists()) continue;
        await set(r, {
          host: uid,
          status: "lobby",
          createdAt: serverTimestamp(),
          players: { [uid]: { name: name.trim(), color: CHIP_COLORS[0], joinedAt: Date.now(), online: true } },
        });
        setMe(uid);
        setRoom(null);
        setCode(c);
        return { ok: true as const, code: c };
      }
      return { ok: false as const, error: "erro" as RoomError };
    } catch (e) {
      return { ok: false as const, error: ((e as Error).message === "sem_firebase" ? "sem_firebase" : "offline") as RoomError };
    }
  }, []);

  const joinRoom = useCallback(async (rawCode: string, name: string) => {
    const c = normalizeCode(rawCode);
    try {
      const { uid, db } = await connect();
      const snap = await get(ref(db, `rooms/${c}`));
      const current = normalizeRoom(snap.val());
      if (!current || current.status === "closed") return { ok: false as const, error: "nao_existe" as RoomError };
      const already = current.players[uid];
      if (!already) {
        if (current.status !== "lobby") return { ok: false as const, error: "ja_comecou" as RoomError };
        const list = Object.values(current.players);
        if (list.length >= MAX_ROOM_PLAYERS) return { ok: false as const, error: "cheia" as RoomError };
        if (list.some((p) => p.name.toLowerCase() === name.trim().toLowerCase())) return { ok: false as const, error: "nome_repetido" as RoomError };
        const used = list.map((p) => p.color);
        const color = CHIP_COLORS.find((col) => !used.includes(col)) ?? CHIP_COLORS[0];
        await set(ref(db, `rooms/${c}/players/${uid}`), { name: name.trim(), color, joinedAt: Date.now(), online: true });
      }
      setMe(uid);
      setRoom(current);
      latest.current = current;
      setCode(c);
      return { ok: true as const };
    } catch (e) {
      return { ok: false as const, error: ((e as Error).message === "sem_firebase" ? "sem_firebase" : "offline") as RoomError };
    }
  }, []);

  const leaveRoom = useCallback(async () => {
    const r = roomRef.current;
    const current = latest.current;
    setCode(null);
    setRoom(null);
    latest.current = null;
    roomRef.current = null;
    if (!r || !me || !current) return;
    try {
      if (current.host === me) await update(r, { status: "closed" });
      else if (current.status === "lobby") await remove(child(r, `players/${me}`));
      else await set(child(r, `players/${me}/online`), false);
    } catch {
      // Sem internet: a sala marca a pessoa como fora quando a conexão cair
    }
  }, [me]);

  const setDeck = useCallback(async (deck: { id: string; name: string; color: string }) => {
    if (roomRef.current) await update(roomRef.current, { deck });
  }, []);

  const startGame = useCallback(async (cards: GameCard[], withDrinks: boolean) => {
    const r = roomRef.current;
    const current = latest.current;
    if (!r || !current) return;
    const order = Object.entries(current.players)
      .filter(([, p]) => p.online !== false)
      .sort(([, a], [, b]) => a.joinedAt - b.joinedAt)
      .map(([id]) => id);
    const game: RoomGame = { cards, index: 0, order, stats: emptyStats(order), titles: [], votes: {}, withDrinks };
    await remove(child(r, "actions")).catch(() => {});
    latest.current = { ...current, status: "playing", game };
    await update(r, clean({ status: "playing", game }));
  }, []);

  const send = useCallback(
    async (action: Omit<Action, "by">) => {
      const r = roomRef.current;
      if (!r || !me) return;
      await push(child(r, "actions"), { ...action, by: me });
    },
    [me]
  );

  const decide = useCallback(
    async (completed: boolean) => {
      const g = latest.current?.game;
      if (g) await send({ type: "decide", index: g.index, completed } as Omit<Action, "by">);
    },
    [send]
  );

  const vote = useCallback(
    async (chosen: string) => {
      const g = latest.current?.game;
      if (g) await send({ type: "vote", index: g.index, chosen } as Omit<Action, "by">);
    },
    [send]
  );

  const endGame = useCallback(async () => {
    if (roomRef.current) await update(roomRef.current, { status: "over" });
  }, []);

  const backToLobby = useCallback(async () => {
    if (roomRef.current) await update(roomRef.current, { status: "lobby", game: null });
  }, []);

  const value = useMemo<RoomValue>(
    () => ({
      available: hasFirebase,
      code,
      room,
      me,
      isHost,
      players,
      createRoom,
      joinRoom,
      leaveRoom,
      setDeck,
      startGame,
      decide,
      vote,
      endGame,
      backToLobby,
    }),
    [code, room, me, isHost, players, createRoom, joinRoom, leaveRoom, setDeck, startGame, decide, vote, endGame, backToLobby]
  );

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom() {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error("useRoom precisa estar dentro de <RoomProvider>");
  return ctx;
}

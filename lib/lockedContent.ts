/**
 * Cartas dos baralhos pagos: vêm embutidas no app, mas cifradas (ChaCha20-Poly1305).
 * Só abrimos as de um baralho depois que o RevenueCat confirma a compra.
 * Não é cofre (a chave está no app), mas impede ler as cartas abrindo o APK
 * e obriga a mexer no código pra burlar a compra.
 */
import { chacha20poly1305 } from "@noble/ciphers/chacha.js";
import { bytesToUtf8, hexToBytes, utf8ToBytes } from "@noble/ciphers/utils.js";
import type { GameCard } from "./types";

export type SealedDeck = { n: string; d: string };

const KEY_HEX = process.env.EXPO_PUBLIC_CONTENT_KEY ?? "";

function fromBase64(b64: string): Uint8Array {
  const bin = globalThis.atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** Abre as cartas de um baralho. null se a chave faltar ou não bater (build errado). */
export function openSealed(deckId: string, sealed: SealedDeck): GameCard[] | null {
  if (KEY_HEX.length !== 64) return null;
  try {
    const cipher = chacha20poly1305(hexToBytes(KEY_HEX), fromBase64(sealed.n), utf8ToBytes(deckId));
    return JSON.parse(bytesToUtf8(cipher.decrypt(fromBase64(sealed.d)))) as GameCard[];
  } catch {
    return null;
  }
}

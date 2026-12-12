/**
 * Mantém o app atualizado, sem atrapalhar uma partida:
 *
 * 1. Atualização pela internet (EAS Update): mudanças de tela, jogo e cartas.
 *    O app baixa ao abrir e aplica ao voltar pro app, só fora de uma partida.
 * 2. Versão nova na loja (Android): mostra o aviso do Google Play pra atualizar.
 *    É opcional; se a pessoa disser "agora não", pergunta de novo só depois de 2 dias.
 */
import { usePathname } from "expo-router";
import * as Updates from "expo-updates";
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { readJson, writeJson } from "../lib/storage";

const ASK_AGAIN_MS = 2 * 24 * 60 * 60 * 1000;
const ASKED_KEY = "loja-atualizacao-pedida-em";

/** Telas onde recarregar o app perderia algo: partida em andamento, baralho sendo editado */
const busy = (path: string) => path.startsWith("/baralhos") || path.startsWith("/meus-baralhos") || path.startsWith("/sala") || path === "/misturar";

async function askStoreUpdate() {
  if (Platform.OS !== "android") return;
  const askedAt = await readJson<number>(ASKED_KEY);
  if (askedAt && Date.now() - askedAt < ASK_AGAIN_MS) return;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const InApp = require("expo-in-app-updates") as typeof import("expo-in-app-updates");
  const info = await InApp.checkForUpdate();
  if (!info.updateAvailable) return;
  await writeJson(ASKED_KEY, Date.now());
  // Flexível: baixa enquanto a pessoa usa o app e reinicia sozinho no fim
  if (info.flexibleAllowed || info.updateInProgress) await InApp.startUpdate(false);
}

export function AppUpdates() {
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  // Versão nova na loja: pergunta uma vez ao abrir
  useEffect(() => {
    if (__DEV__) return;
    askStoreUpdate().catch(() => {});
  }, []);

  // Atualização pela internet: ao voltar pro app, busca e aplica se não houver partida em andamento
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    let last = AppState.currentState;
    const sub = AppState.addEventListener("change", async (next) => {
      const cameBack = (last === "inactive" || last === "background") && next === "active";
      last = next;
      if (!cameBack) return;
      try {
        const check = await Updates.checkForUpdateAsync();
        if (!check.isAvailable) return;
        const fetched = await Updates.fetchUpdateAsync();
        if (fetched.isNew && !busy(pathRef.current)) await Updates.reloadAsync();
      } catch {
        // Sem internet ou servidor fora: tenta de novo na próxima vez
      }
    });
    return () => sub.remove();
  }, []);

  return null;
}

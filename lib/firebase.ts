/**
 * Firebase (Google) pra partida em vários celulares: Realtime Database guarda a sala
 * e a entrada é anônima (ninguém cria conta). As chaves vêm do .env / variáveis do EAS.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { Auth, getAuth, initializeAuth, Persistence, signInAnonymously } from "firebase/auth";
import { Database, getDatabase } from "firebase/database";
import { Platform } from "react-native";

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.EXPO_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

/** As chaves estão configuradas (sem elas, a opção de vários celulares fica escondida) */
export const hasFirebase = Boolean(config.apiKey && config.databaseURL && config.projectId && config.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Database | null = null;

function init() {
  if (app) return;
  app = getApps().length ? getApp() : initializeApp(config);
  if (Platform.OS === "web") {
    auth = getAuth(app);
  } else {
    // A versão pra React Native guarda a entrada no aparelho: a pessoa continua a mesma ao reabrir o app
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getReactNativePersistence } = require("@firebase/auth") as {
      getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence;
    };
    try {
      auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
    } catch {
      auth = getAuth(app);
    }
  }
  db = getDatabase(app);
}

/** Entra (anônimo) e devolve o id da pessoa e o banco. Lança erro sem internet. */
export async function connect(): Promise<{ uid: string; db: Database }> {
  if (!hasFirebase) throw new Error("sem_firebase");
  init();
  const a = auth as Auth;
  const user = a.currentUser ?? (await signInAnonymously(a)).user;
  return { uid: user.uid, db: db as Database };
}

import { currentLang, tr } from "../context/LanguageContext";
import { hasKey, StringKey } from "./i18n";
/**
 * Conversa com a API do Vira!.
 * O endereço vem de EXPO_PUBLIC_API_URL (arquivo .env na raiz do app).
 * Sem endereço, o app funciona só com o conteúdo embutido.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "").replace(/\/$/, "");
export const hasApi = API_URL.length > 0;

/** O servidor no plano grátis do Railway pode estar "dormindo": dá tempo pra ele acordar */
const TIMEOUT_MS = 20000;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public data: Record<string, unknown> = {}
  ) {
    super(message);
  }
  /** Sem internet ou servidor fora do ar */
  get offline() {
    return this.status === 0;
  }
}

/** Mensagem no idioma do app: usa a tradução do código de erro; sem tradução, a do servidor (em português) ou uma genérica */
function errorText(code: string, serverMessage: string | undefined): string {
  const key = `erros.${code}` as StringKey;
  if (hasKey(key)) return tr(key);
  return currentLang() === "pt" && serverMessage ? serverMessage : tr("erros.erro");
}

export async function api<T>(
  path: string,
  { method = "GET", body, token }: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  if (!hasApi) throw new ApiError(0, "sem_servidor", errorText("sem_servidor", undefined));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, "offline", errorText("offline", undefined));
  } finally {
    clearTimeout(timer);
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(res.status, json.error ?? "erro", errorText(json.error ?? "erro", json.message), json);
  }
  return json as T;
}

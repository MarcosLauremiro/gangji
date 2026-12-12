/** Endereço do site do Vira! (convites da sala e links pra loja) */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL ?? "https://vira.app.br").replace(/\/$/, "");

/** Link do convite da sala: abre o app se instalado; senão, a página manda pra loja */
export const roomLink = (code: string) => `${SITE_URL}/sala?c=${code}`;

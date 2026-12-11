/**
 * Serviço de login por QR Code.
 *
 * Fluxo:
 *  1. O navegador (tela de login) cria uma sessão e exibe a URL dela como QR Code.
 *  2. Um dispositivo já autenticado (app móvel) lê o QR e avisa que escaneou.
 *  3. O usuário confirma no dispositivo e a tela de login recebe o "approved".
 *
 * Ainda não existe backend, então a implementação abaixo é um mock que usa
 * BroadcastChannel: abrir a URL do QR em outra aba do MESMO navegador faz o
 * papel do app móvel. Para integrar com uma API real, basta substituir as
 * funções exportadas mantendo as mesmas assinaturas (ex.: POST para criar a
 * sessão e WebSocket/SSE no `subscribeToQrSession`).
 */

export const QR_SESSION_TTL_MS = 2 * 60 * 1000;
export const QR_URL_PARAM = "qr";

export interface QrLoginUser {
  username: string;
  email: string;
}

export interface QrLoginSession {
  id: string;
  url: string;
  expiresAt: number;
}

export type QrLoginEvent =
  | { type: "scanned"; user: QrLoginUser }
  | { type: "approved"; user: QrLoginUser }
  | { type: "denied" };

type ChannelMessage =
  | { type: "scan"; sessionId: string; user: QrLoginUser }
  | { type: "scan-ack"; sessionId: string }
  | { type: "approve"; sessionId: string; user: QrLoginUser }
  | { type: "deny"; sessionId: string };

const CHANNEL_NAME = "typecord-qr-login";
const SCAN_ACK_TIMEOUT_MS = 1500;

function openChannel(): BroadcastChannel {
  return new BroadcastChannel(CHANNEL_NAME);
}

function buildSessionUrl(sessionId: string): string {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set(QR_URL_PARAM, sessionId);
  return url.toString();
}

/* ------------------------------------------------------------------ */
/* Lado da tela de login                                               */
/* ------------------------------------------------------------------ */

export async function createQrSession(): Promise<QrLoginSession> {
  // Simula a latência da chamada ao servidor.
  await new Promise((resolve) => setTimeout(resolve, 300));

  const id = crypto.randomUUID();
  return {
    id,
    url: buildSessionUrl(id),
    expiresAt: Date.now() + QR_SESSION_TTL_MS,
  };
}

/**
 * Escuta os eventos de uma sessão. Retorna a função para cancelar a inscrição.
 * Leituras feitas após `expiresAt` são ignoradas (o QR não vale mais), mas uma
 * sessão já escaneada continua aceitando a confirmação.
 */
export function subscribeToQrSession(
  session: QrLoginSession,
  onEvent: (event: QrLoginEvent) => void,
): () => void {
  const channel = openChannel();
  let scanned = false;

  channel.onmessage = ({ data }: MessageEvent<ChannelMessage>) => {
    if (data.sessionId !== session.id) return;

    switch (data.type) {
      case "scan":
        if (Date.now() >= session.expiresAt) return;
        scanned = true;
        channel.postMessage({
          type: "scan-ack",
          sessionId: session.id,
        } satisfies ChannelMessage);
        onEvent({ type: "scanned", user: data.user });
        break;
      case "approve":
        if (scanned) onEvent({ type: "approved", user: data.user });
        break;
      case "deny":
        if (scanned) onEvent({ type: "denied" });
        break;
    }
  };

  return () => channel.close();
}

/* ------------------------------------------------------------------ */
/* Lado do dispositivo que escaneia (app móvel)                        */
/* ------------------------------------------------------------------ */

/** Informa que o QR foi lido. Resolve `false` se a sessão não existe ou expirou. */
export function reportQrScan(
  sessionId: string,
  user: QrLoginUser,
): Promise<boolean> {
  return new Promise((resolve) => {
    const channel = openChannel();

    const timeout = window.setTimeout(() => {
      channel.close();
      resolve(false);
    }, SCAN_ACK_TIMEOUT_MS);

    channel.onmessage = ({ data }: MessageEvent<ChannelMessage>) => {
      if (data.type === "scan-ack" && data.sessionId === sessionId) {
        window.clearTimeout(timeout);
        channel.close();
        resolve(true);
      }
    };

    channel.postMessage({ type: "scan", sessionId, user } satisfies ChannelMessage);
  });
}

export function approveQrLogin(sessionId: string, user: QrLoginUser): void {
  const channel = openChannel();
  channel.postMessage({ type: "approve", sessionId, user } satisfies ChannelMessage);
  channel.close();
}

export function denyQrLogin(sessionId: string): void {
  const channel = openChannel();
  channel.postMessage({ type: "deny", sessionId } satisfies ChannelMessage);
  channel.close();
}

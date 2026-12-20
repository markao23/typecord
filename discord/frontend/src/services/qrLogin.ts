/**
 * Login por QR Code, usando o backend (ver discord/backend/README.md).
 *
 * Fluxo:
 *  1. A tela de login cria uma sessão (`POST /api/auth/qr`), mostra a URL dela
 *     como QR Code e escuta os eventos pelo Socket.IO.
 *  2. Um dispositivo já logado abre a URL e avisa que escaneou.
 *  3. O usuário confirma no dispositivo e a tela de login recebe um token novo.
 */
import { apiRequest, ApiError } from "./api";
import type { Session } from "./auth";
import { connectSocket } from "./socket";

export const QR_URL_PARAM = "qr";

/** Quem escaneou o código (exibido em "Confira seu celular!"). */
export interface QrLoginUser {
  username: string;
  email: string;
}

export interface QrLoginSession {
  id: string;
  /** Só esta tela conhece: é exigido para escutar a sessão. Nunca vai no QR. */
  secret: string;
  url: string;
  expiresAt: number;
}

export type QrLoginEvent =
  | { type: "scanned"; user: QrLoginUser }
  | { type: "approved"; session: Session }
  | { type: "denied" }
  | { type: "expired" };

/**
 * A URL do QR é montada aqui, a partir do endereço atual do site: assim ela
 * funciona também quando o site é aberto por um túnel ou pelo IP da rede.
 */
function buildSessionUrl(sessionId: string): string {
  const url = new URL(window.location.pathname, window.location.origin);
  url.searchParams.set(QR_URL_PARAM, sessionId);
  return url.toString();
}

/* ------------------------------------------------------------------ */
/* Lado da tela de login                                               */
/* ------------------------------------------------------------------ */

export async function createQrSession(): Promise<QrLoginSession> {
  const { id, secret, expiresAt } = await apiRequest<{
    id: string;
    secret: string;
    expiresAt: number;
  }>("/auth/qr", { method: "POST" });

  return { id, secret, expiresAt, url: buildSessionUrl(id) };
}

/** Escuta os eventos de uma sessão. Retorna a função para parar de escutar. */
export function subscribeToQrSession(
  session: QrLoginSession,
  onEvent: (event: QrLoginEvent) => void,
): () => void {
  const socket = connectSocket();

  // A cada (re)conexão o servidor esquece as inscrições: inscreve de novo.
  socket.on("connect", () => {
    socket.emit("qr:subscribe", { id: session.id, secret: session.secret }, (response) => {
      if (!response.ok) onEvent({ type: "expired" });
    });
  });
  socket.on("qr:scanned", ({ user }) => onEvent({ type: "scanned", user }));
  socket.on("qr:approved", (approved) => onEvent({ type: "approved", session: approved }));
  socket.on("qr:denied", () => onEvent({ type: "denied" }));
  socket.on("qr:expired", () => onEvent({ type: "expired" }));

  return () => {
    socket.disconnect();
  };
}

/* ------------------------------------------------------------------ */
/* Lado do dispositivo que escaneia (já logado)                        */
/* ------------------------------------------------------------------ */

/** Informa que o QR foi lido. Resolve `false` se a sessão não existe, expirou ou já foi usada. */
export async function reportQrScan(sessionId: string, token: string): Promise<boolean> {
  try {
    await apiRequest(`/auth/qr/${sessionId}/scan`, { method: "POST", token });
    return true;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 409)) return false;
    throw err;
  }
}

export function approveQrLogin(sessionId: string, token: string): Promise<void> {
  return apiRequest(`/auth/qr/${sessionId}/approve`, { method: "POST", token });
}

export function denyQrLogin(sessionId: string, token: string): Promise<void> {
  return apiRequest(`/auth/qr/${sessionId}/deny`, { method: "POST", token });
}

import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { User } from "../modules/auth/auth.service.js";
import type { Channel, ChatMessage } from "../modules/chat/chat.repository.js";
import type { QrScannerProfile } from "../modules/qr-login/qr-login.service.js";

export type AckResponse = { ok: true } | { ok: false; error: string };

/** Eventos que o servidor envia ao navegador. */
export interface ServerToClientEvents {
  "qr:scanned": (payload: { user: QrScannerProfile }) => void;
  "qr:approved": (payload: { token: string; user: User }) => void;
  "qr:denied": () => void;
  "qr:expired": () => void;
  /** Só para sockets autenticados. */
  "chat:message": (message: ChatMessage) => void;
  /** Só para sockets autenticados. */
  "chat:channel-created": (channel: Channel) => void;
}

/** Eventos que o navegador envia ao servidor. */
export interface ClientToServerEvents {
  "qr:subscribe": (
    payload: { id: string; secret: string },
    ack: (response: AckResponse) => void,
  ) => void;
}

/** Eventos entre servidores (exigido pela tipagem do Socket.IO); não usamos. */
export type InterServerEvents = Record<string, never>;

export interface SocketData {
  /** Preenchido quando a conexão traz um token válido em `auth.token`. */
  user: User | null;
}

export type SocketServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>;

/** Sala de quem está logado: recebe as mensagens de todos os canais. */
export const CHAT_ROOM = "chat";

export function createSocketServer(
  httpServer: HttpServer,
  corsOrigin: string,
): SocketServer {
  return new Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>(
    httpServer,
    { cors: { origin: corsOrigin, credentials: true } },
  );
}

/**
 * Autentica a conexão pelo token de login (`io(url, { auth: { token } })`).
 * Sem token a conexão é aceita como anônima (a tela de login usa o QR assim);
 * com token inválido ela é recusada, para o cliente saber que precisa entrar de novo.
 */
export function registerSocketAuth(
  io: SocketServer,
  resolveToken: (token: string) => Promise<User | null>,
) {
  io.use(async (socket, next) => {
    const token: unknown = socket.handshake.auth?.token;
    socket.data.user = null;
    if (token === undefined || token === null || token === "") return next();

    const user = typeof token === "string" ? await resolveToken(token).catch(() => null) : null;
    if (!user) return next(new Error("unauthorized"));

    socket.data.user = user;
    next();
  });

  io.on("connection", (socket) => {
    if (socket.data.user) void socket.join(CHAT_ROOM);
  });
}

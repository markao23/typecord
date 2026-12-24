import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "./api";
import type { User } from "./auth";
import type { Channel, ChatMessage } from "./chat";

/** Espelha os tipos de discord/backend/src/realtime/socket.ts. */
export interface ServerToClientEvents {
  "qr:scanned": (payload: { user: { username: string; email: string } }) => void;
  "qr:approved": (payload: { token: string; user: User }) => void;
  "qr:denied": () => void;
  "qr:expired": () => void;
  "chat:message": (message: ChatMessage) => void;
  "chat:channel-created": (channel: Channel) => void;
}

export interface ClientToServerEvents {
  "qr:subscribe": (
    payload: { id: string; secret: string },
    ack: (response: { ok: true } | { ok: false; error: string }) => void,
  ) => void;
}

export type AppSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/**
 * Conecta no Socket.IO do backend. Com `token`, a conexão é de um usuário logado
 * e recebe o chat.
 * - Em desenvolvimento: mesmo endereço do site (o Vite repassa pelo proxy).
 * - Em produção: o backend do `VITE_API_URL` (o site e a API ficam em domínios diferentes).
 */
export function connectSocket(token?: string): AppSocket {
  return io(API_BASE_URL || undefined, { auth: token ? { token } : {} });
}

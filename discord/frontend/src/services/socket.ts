import { io, type Socket } from "socket.io-client";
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
 * Conecta no Socket.IO do backend (mesmo endereço do site, via proxy do Vite).
 * Com `token`, a conexão é de um usuário logado e recebe o chat.
 */
export function connectSocket(token?: string): AppSocket {
  return io({ auth: token ? { token } : {} });
}

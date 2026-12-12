import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import type { User } from "../modules/auth/auth.service.js";
import type { QrScannerProfile } from "../modules/qr-login/qr-login.service.js";

export type AckResponse = { ok: true } | { ok: false; error: string };

/** Eventos que o servidor envia ao navegador. */
export interface ServerToClientEvents {
  "qr:scanned": (payload: { user: QrScannerProfile }) => void;
  "qr:approved": (payload: { token: string; user: User }) => void;
  "qr:denied": () => void;
  "qr:expired": () => void;
}

/** Eventos que o navegador envia ao servidor. */
export interface ClientToServerEvents {
  "qr:subscribe": (
    payload: { id: string; secret: string },
    ack: (response: AckResponse) => void,
  ) => void;
}

export type SocketServer = Server<ClientToServerEvents, ServerToClientEvents>;

export function createSocketServer(
  httpServer: HttpServer,
  corsOrigin: string,
): SocketServer {
  return new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
    cors: { origin: corsOrigin, credentials: true },
  });
}

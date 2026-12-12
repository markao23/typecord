import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { buildApp, DEV_USER, type BuildAppOptions } from "../app.js";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "../realtime/socket.js";

export type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Sobe o app numa porta livre e devolve helpers para HTTP e Socket.IO. */
export async function startTestServer(options: BuildAppOptions = {}) {
  const app = buildApp({ logger: false, ...options });
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;
  const sockets: TestSocket[] = [];

  async function request(
    method: string,
    path: string,
    { token, body }: { token?: string; body?: unknown } = {},
  ) {
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers["content-type"] = "application/json";

    const res = await fetch(baseUrl + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  }

  async function login() {
    const res = await request("POST", "/auth/login", {
      body: { email: DEV_USER.email, password: DEV_USER.password },
    });
    return res.body.token as string;
  }

  async function connectSocket(): Promise<TestSocket> {
    const socket: TestSocket = connect(baseUrl, { transports: ["websocket"] });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", reject);
    });
    return socket;
  }

  async function close() {
    for (const socket of sockets) socket.disconnect();
    await app.close();
  }

  return { app, request, login, connectSocket, close };
}

/** Resolve com o payload do próximo `event`, ou falha após `timeoutMs`. */
export function nextEvent<E extends keyof ServerToClientEvents>(
  socket: TestSocket,
  event: E,
  timeoutMs = 2000,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`Evento "${event}" não chegou`)),
      timeoutMs,
    );
    // Cast: o tipo genérico do listener não é inferido para um `E` genérico.
    socket.once(event, ((payload: never) => {
      clearTimeout(timer);
      resolve(payload);
    }) as never);
  });
}

import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { buildApp, type BuildAppOptions } from "../app.js";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "../realtime/socket.js";
import { InMemoryChatRepository } from "./in-memory-chat-repository.js";
import { InMemoryUserRepository } from "./in-memory-user-repository.js";

export type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const TEST_USER = {
  username: "admin",
  email: "admin@discord.com",
  password: "senha-forte-123",
};

/**
 * Sobe o app numa porta livre, com usuários em memória (sem MySQL),
 * e devolve helpers para HTTP e Socket.IO.
 */
export async function startTestServer(options: BuildAppOptions = {}) {
  const users = new InMemoryUserRepository();
  const chat = new InMemoryChatRepository();
  const app = buildApp({
    logger: false,
    users,
    chat,
    checkDatabase: async () => true,
    ...options,
  });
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

  /** Cadastra o `TEST_USER` (se ainda não existe) e devolve um token dele. */
  async function login() {
    if (!(await users.findByEmail(TEST_USER.email))) {
      const res = await request("POST", "/api/auth/register", { body: TEST_USER });
      if (res.status !== 201) throw new Error(`Cadastro falhou: ${res.status}`);
    }
    const res = await request("POST", "/api/auth/login", {
      body: { email: TEST_USER.email, password: TEST_USER.password },
    });
    return res.body.token as string;
  }

  /** Cadastra um usuário qualquer e devolve o token dele. */
  async function registerUser(username: string) {
    const res = await request("POST", "/api/auth/register", {
      body: { username, email: `${username}@teste.com`, password: "senha-forte-123" },
    });
    if (res.status !== 201) throw new Error(`Cadastro falhou: ${res.status}`);
    return res.body.token as string;
  }

  /** Conecta no Socket.IO; com `token`, como usuário logado. */
  async function connectSocket(token?: string): Promise<TestSocket> {
    const socket: TestSocket = connect(baseUrl, {
      transports: ["websocket"],
      auth: token === undefined ? {} : { token },
      reconnection: false,
    });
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

  return { app, users, chat, request, login, registerUser, connectSocket, close };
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

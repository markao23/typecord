import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { env } from "../../env.js";
import {
  nextEvent,
  startTestServer,
  TEST_USER,
  type TestSocket,
} from "../../test/helpers.js";

type Server = Awaited<ReturnType<typeof startTestServer>>;

/** Tela de login: cria a sessão e se inscreve nos eventos dela. */
async function openLoginScreen(server: Server) {
  const created = await server.request("POST", "/api/auth/qr");
  assert.equal(created.status, 201);

  const socket = await server.connectSocket();
  const ack = await socket.emitWithAck("qr:subscribe", {
    id: created.body.id,
    secret: created.body.secret,
  });
  assert.deepEqual(ack, { ok: true });

  return { session: created.body, socket };
}

describe("login por QR Code", () => {
  let server: Server;
  afterEach(() => server.close());

  it("escanear e aprovar entrega um token válido à tela de login", async () => {
    server = await startTestServer();
    const { session, socket } = await openLoginScreen(server);
    const deviceToken = await server.login();

    assert.equal(session.url, new URL(`/?qr=${session.id}`, env.FRONTEND_URL).href);

    const scanned = nextEvent(socket, "qr:scanned");
    const scan = await server.request("POST", `/api/auth/qr/${session.id}/scan`, {
      token: deviceToken,
    });
    assert.equal(scan.status, 204);
    assert.deepEqual(await scanned, {
      user: { username: TEST_USER.username, email: TEST_USER.email },
    });

    const approved = nextEvent(socket, "qr:approved");
    const approve = await server.request("POST", `/api/auth/qr/${session.id}/approve`, {
      token: deviceToken,
    });
    assert.equal(approve.status, 204);

    const { token, user } = await approved;
    assert.notEqual(token, deviceToken);
    assert.equal(user.email, TEST_USER.email);

    const me = await server.request("GET", "/api/auth/me", { token });
    assert.equal(me.status, 200);

    // A sessão só pode ser usada uma vez.
    const again = await server.request("POST", `/api/auth/qr/${session.id}/approve`, {
      token: deviceToken,
    });
    assert.equal(again.status, 404);
  });

  it("recusar avisa a tela de login", async () => {
    server = await startTestServer();
    const { session, socket } = await openLoginScreen(server);
    const deviceToken = await server.login();

    await server.request("POST", `/api/auth/qr/${session.id}/scan`, { token: deviceToken });

    const denied = nextEvent(socket, "qr:denied");
    const deny = await server.request("POST", `/api/auth/qr/${session.id}/deny`, {
      token: deviceToken,
    });
    assert.equal(deny.status, 204);
    await denied;
  });

  it("não aprova sem escanear antes", async () => {
    server = await startTestServer();
    const { session } = await openLoginScreen(server);
    const deviceToken = await server.login();

    const approve = await server.request("POST", `/api/auth/qr/${session.id}/approve`, {
      token: deviceToken,
    });
    assert.equal(approve.status, 409);
  });

  it("exige dispositivo autenticado", async () => {
    server = await startTestServer();
    const { session } = await openLoginScreen(server);

    const scan = await server.request("POST", `/api/auth/qr/${session.id}/scan`);
    assert.equal(scan.status, 401);
  });

  it("rejeita sessão inexistente e id malformado", async () => {
    server = await startTestServer();
    const deviceToken = await server.login();

    for (const id of [crypto.randomUUID(), "nao-e-uuid"]) {
      const res = await server.request("POST", `/api/auth/qr/${id}/scan`, {
        token: deviceToken,
      });
      assert.equal(res.status, 404);
    }
  });

  it("só quem tem o secret escuta a sessão", async () => {
    server = await startTestServer();
    const created = await server.request("POST", "/api/auth/qr");
    const socket: TestSocket = await server.connectSocket();

    const ack = await socket.emitWithAck("qr:subscribe", {
      id: created.body.id,
      secret: "chute",
    });
    assert.deepEqual(ack, { ok: false, error: "invalid_session" });
  });

  it("expira a sessão não lida e avisa a tela de login", async () => {
    server = await startTestServer({ qrSessionTtlMs: 100 });
    const { session, socket } = await openLoginScreen(server);
    const expired = nextEvent(socket, "qr:expired");
    const deviceToken = await server.login();

    await expired;

    const scan = await server.request("POST", `/api/auth/qr/${session.id}/scan`, {
      token: deviceToken,
    });
    assert.equal(scan.status, 404);
  });
});

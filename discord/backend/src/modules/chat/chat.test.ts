import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { nextEvent, startTestServer, type TestSocket } from "../../test/helpers.js";
import { MESSAGE_MAX_LENGTH } from "./chat.routes.js";

type Server = Awaited<ReturnType<typeof startTestServer>>;

describe("chat", () => {
  let server: Server;
  let ana: string;
  let bia: string;
  let geral: { id: string; name: string };

  beforeEach(async () => {
    server = await startTestServer();
    ana = await server.registerUser("ana");
    bia = await server.registerUser("bia");
    const res = await server.request("GET", "/api/chat/channels", { token: ana });
    geral = res.body.channels.find((c: { name: string }) => c.name === "geral");
  });
  afterEach(() => server.close());

  const send = (token: string, channelId: string, content: string) =>
    server.request("POST", `/api/chat/channels/${channelId}/messages`, {
      token,
      body: { content },
    });

  it("exige login em todas as rotas", async () => {
    const routes = [
      ["GET", "/api/chat/channels"],
      ["POST", "/api/chat/channels"],
      ["GET", `/api/chat/channels/${geral.id}/messages`],
      ["POST", `/api/chat/channels/${geral.id}/messages`],
    ] as const;

    for (const [method, path] of routes) {
      const res = await server.request(method, path, method === "POST" ? { body: {} } : {});
      assert.equal(res.status, 401, `${method} ${path}`);
    }
  });

  it("a mensagem de um usuário chega em tempo real para o outro", async () => {
    const socketDaBia = await server.connectSocket(bia);
    const chegou = nextEvent(socketDaBia, "chat:message");

    const res = await send(ana, geral.id, "  oi, bia!  ");
    assert.equal(res.status, 201);

    const message = await chegou;
    assert.equal(message.content, "oi, bia!");
    assert.equal(message.channelId, geral.id);
    assert.equal(message.author.username, "ana");
    assert.deepEqual(message, res.body.message);
  });

  it("guarda o histórico em ordem e pagina com `before`", async () => {
    for (let i = 1; i <= 5; i++) await send(ana, geral.id, `msg ${i}`);

    const history = (path: string) =>
      server.request("GET", `/api/chat/channels/${geral.id}/messages${path}`, { token: bia });

    const all = await history("");
    assert.deepEqual(
      all.body.messages.map((m: { content: string }) => m.content),
      ["msg 1", "msg 2", "msg 3", "msg 4", "msg 5"],
    );

    const last2 = await history("?limit=2");
    assert.deepEqual(last2.body.messages.map((m: { content: string }) => m.content), ["msg 4", "msg 5"]);

    const older = await history(`?limit=2&before=${last2.body.messages[0].id}`);
    assert.deepEqual(older.body.messages.map((m: { content: string }) => m.content), ["msg 2", "msg 3"]);

    assert.equal((await history("?limit=0")).status, 400);
  });

  it("cria canais e avisa todo mundo", async () => {
    const socketDaBia = await server.connectSocket(bia);
    const avisado = nextEvent(socketDaBia, "chat:channel-created");

    const res = await server.request("POST", "/api/chat/channels", {
      token: ana,
      body: { name: "  Jogos Online " },
    });
    assert.equal(res.status, 201);
    assert.equal(res.body.channel.name, "jogos-online");
    assert.deepEqual(await avisado, res.body.channel);

    const repetido = await server.request("POST", "/api/chat/channels", {
      token: bia,
      body: { name: "JOGOS online" },
    });
    assert.equal(repetido.status, 409);

    const invalido = await server.request("POST", "/api/chat/channels", {
      token: bia,
      body: { name: "canal!" },
    });
    assert.equal(invalido.status, 400);
  });

  it("valida a mensagem e o canal", async () => {
    assert.equal((await send(ana, geral.id, "   ")).status, 400);
    assert.equal((await send(ana, geral.id, "x".repeat(MESSAGE_MAX_LENGTH + 1))).status, 400);
    assert.equal((await send(ana, geral.id, "x".repeat(MESSAGE_MAX_LENGTH))).status, 201);
    assert.equal((await send(ana, crypto.randomUUID(), "oi")).status, 404);
    assert.equal((await send(ana, "nao-e-uuid", "oi")).status, 404);
  });

  it("socket sem login não recebe mensagens do chat", async () => {
    const anonimo: TestSocket = await server.connectSocket();
    const logado = await server.connectSocket(bia);
    let vazou = false;
    anonimo.on("chat:message", () => (vazou = true));

    const chegou = nextEvent(logado, "chat:message");
    await send(ana, geral.id, "segredo");
    await chegou;

    assert.equal(vazou, false);
  });

  it("recusa socket com token inválido", async () => {
    await assert.rejects(server.connectSocket("token-falso"), /unauthorized/);
  });
});

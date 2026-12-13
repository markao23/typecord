import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { startTestServer, TEST_USER } from "../../test/helpers.js";
import { hashPassword, verifyPassword } from "./password.js";

type Server = Awaited<ReturnType<typeof startTestServer>>;

describe("hash de senha", () => {
  it("gera hashes diferentes para a mesma senha e confere só a correta", async () => {
    const a = await hashPassword("minha-senha");
    const b = await hashPassword("minha-senha");

    assert.notEqual(a, b, "cada hash usa um salt novo");
    assert.match(a, /^scrypt\$16384\$8\$1\$[\w-]+\$[\w-]+$/);
    assert.equal(await verifyPassword("minha-senha", a), true);
    assert.equal(await verifyPassword("outra-senha", a), false);
    assert.equal(await verifyPassword("minha-senha", "lixo"), false);
  });
});

describe("POST /api/auth/register", () => {
  let server: Server;
  beforeEach(async () => {
    server = await startTestServer();
  });
  afterEach(() => server.close());

  it("cadastra, entra na conta e salva só o hash da senha", async () => {
    const res = await server.request("POST", "/api/auth/register", {
      body: { ...TEST_USER, email: "  Admin@Discord.com " },
    });

    assert.equal(res.status, 201);
    assert.equal(typeof res.body.token, "string");
    assert.deepEqual(Object.keys(res.body.user).sort(), ["email", "id", "username"]);
    assert.equal(res.body.user.email, TEST_USER.email);

    const [stored] = server.users.records.values();
    assert.ok(stored);
    assert.notEqual(stored.passwordHash, TEST_USER.password);
    assert.ok(!stored.passwordHash.includes(TEST_USER.password));
    assert.equal(await verifyPassword(TEST_USER.password, stored.passwordHash), true);

    const me = await server.request("GET", "/api/auth/me", { token: res.body.token });
    assert.equal(me.status, 200);
  });

  it("recusa e-mail e username repetidos", async () => {
    await server.request("POST", "/api/auth/register", { body: TEST_USER });

    const sameEmail = await server.request("POST", "/api/auth/register", {
      body: { ...TEST_USER, username: "outro" },
    });
    assert.equal(sameEmail.status, 409);
    assert.ok(sameEmail.body.errors.email);

    const sameUsername = await server.request("POST", "/api/auth/register", {
      body: { ...TEST_USER, username: "ADMIN", email: "outro@discord.com" },
    });
    assert.equal(sameUsername.status, 409);
    assert.ok(sameUsername.body.errors.username);
  });

  it("valida os campos", async () => {
    const res = await server.request("POST", "/api/auth/register", {
      body: { username: "a b", email: "nao-e-email", password: "curta" },
    });

    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ["email", "password", "username"]);
  });
});

describe("POST /api/auth/login", () => {
  let server: Server;
  beforeEach(async () => {
    server = await startTestServer();
    await server.request("POST", "/api/auth/register", { body: TEST_USER });
  });
  afterEach(() => server.close());

  it("entra com e-mail e senha corretos", async () => {
    const res = await server.request("POST", "/api/auth/login", {
      body: { email: TEST_USER.email.toUpperCase(), password: TEST_USER.password },
    });

    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, "string");
    assert.equal(res.body.user.email, TEST_USER.email);
    assert.equal(res.body.user.passwordHash, undefined);
  });

  it("recusa senha errada e e-mail inexistente com a mesma resposta", async () => {
    const wrongPassword = await server.request("POST", "/api/auth/login", {
      body: { email: TEST_USER.email, password: "errada" },
    });
    const unknownEmail = await server.request("POST", "/api/auth/login", {
      body: { email: "ninguem@discord.com", password: TEST_USER.password },
    });

    assert.equal(wrongPassword.status, 401);
    assert.deepEqual(unknownEmail, wrongPassword);
  });

  it("valida o corpo do login", async () => {
    const res = await server.request("POST", "/api/auth/login", { body: { email: "" } });
    assert.equal(res.status, 400);
  });

  it("/api/auth/me exige token e logout o invalida", async () => {
    assert.equal((await server.request("GET", "/api/auth/me")).status, 401);

    const token = await server.login();
    const me = await server.request("GET", "/api/auth/me", { token });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, TEST_USER.email);

    assert.equal((await server.request("POST", "/api/auth/logout", { token })).status, 204);
    assert.equal((await server.request("GET", "/api/auth/me", { token })).status, 401);
  });
});

describe("GET /api/health", () => {
  it("responde 503 quando o banco está fora do ar", async () => {
    const server = await startTestServer({ checkDatabase: async () => false });
    try {
      const res = await server.request("GET", "/api/health");
      assert.equal(res.status, 503);
      assert.equal(res.body.services.database, "down");
    } finally {
      await server.close();
    }
  });

  it("não vaza detalhes de erros internos", async () => {
    const server = await startTestServer();
    server.users.findByEmail = async () => {
      throw new Error("connect ECONNREFUSED 127.0.0.1:3306");
    };
    try {
      const res = await server.request("POST", "/api/auth/login", {
        body: { email: TEST_USER.email, password: TEST_USER.password },
      });
      assert.equal(res.status, 500);
      assert.deepEqual(res.body, { message: "Erro interno do servidor." });
    } finally {
      await server.close();
    }
  });
});

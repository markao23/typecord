import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { DEV_USER } from "../../app.js";
import { startTestServer } from "../../test/helpers.js";

describe("auth", () => {
  let server: Awaited<ReturnType<typeof startTestServer>>;
  before(async () => {
    server = await startTestServer();
  });
  after(() => server.close());

  it("entra com e-mail e senha corretos", async () => {
    const res = await server.request("POST", "/auth/login", {
      body: { email: DEV_USER.email.toUpperCase(), password: DEV_USER.password },
    });

    assert.equal(res.status, 200);
    assert.equal(typeof res.body.token, "string");
    assert.equal(res.body.user.email, DEV_USER.email);
    assert.equal(res.body.user.passwordHash, undefined);
  });

  it("recusa senha errada e e-mail inexistente com a mesma resposta", async () => {
    const wrongPassword = await server.request("POST", "/auth/login", {
      body: { email: DEV_USER.email, password: "errada" },
    });
    const unknownEmail = await server.request("POST", "/auth/login", {
      body: { email: "ninguem@discord.com", password: "123456" },
    });

    assert.equal(wrongPassword.status, 401);
    assert.deepEqual(unknownEmail, wrongPassword);
  });

  it("valida o corpo do login", async () => {
    const res = await server.request("POST", "/auth/login", { body: { email: "" } });
    assert.equal(res.status, 400);
  });

  it("/auth/me exige token e logout o invalida", async () => {
    assert.equal((await server.request("GET", "/auth/me")).status, 401);

    const token = await server.login();
    const me = await server.request("GET", "/auth/me", { token });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.email, DEV_USER.email);

    assert.equal((await server.request("POST", "/auth/logout", { token })).status, 204);
    assert.equal((await server.request("GET", "/auth/me", { token })).status, 401);
  });
});

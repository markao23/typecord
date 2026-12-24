import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Ajv } from "ajv";
import addFormatsModule from "ajv-formats";
import { buildApp } from "../app.js";
import { startTestServer } from "../test/helpers.js";
import { InMemoryChatRepository } from "../test/in-memory-chat-repository.js";
import { InMemoryUserRepository } from "../test/in-memory-user-repository.js";
import { DOCS_PREFIX } from "./openapi.js";

// ajv-formats é CommonJS: o default vem embrulhado quando importado de ESM.
const addFormats = addFormatsModule as unknown as typeof addFormatsModule.default;

type JsonSchema = Record<string, unknown> & { example?: unknown };

interface Operation {
  tags?: string[];
  summary?: string;
  security?: unknown[];
  requestBody?: { content: { "application/json": { schema: JsonSchema } } };
  responses: Record<string, { content?: { "application/json"?: { schema: JsonSchema } } }>;
}

interface Spec {
  openapi: string;
  paths: Record<string, Record<string, Operation>>;
}

const METHODS = ["get", "post", "put", "patch", "delete"];

function operations(spec: Spec) {
  return Object.entries(spec.paths).flatMap(([path, item]) =>
    Object.entries(item)
      .filter(([method]) => METHODS.includes(method))
      .map(([method, op]) => ({ method: method.toUpperCase(), path, op })),
  );
}

function testApp(options: { docs?: boolean } = {}) {
  return buildApp({
    logger: false,
    users: new InMemoryUserRepository(),
    chat: new InMemoryChatRepository(),
    checkDatabase: async () => true,
    ...options,
  });
}

describe("Swagger (/api/docs)", () => {
  it("documenta todas as rotas da API, com tag, resumo e respostas", async () => {
    const app = testApp();
    const registered = new Set<string>();
    app.addHook("onRoute", (route) => {
      if (!route.url.startsWith("/api/") || route.url.startsWith(DOCS_PREFIX)) return;
      for (const method of [route.method].flat()) {
        if (method === "HEAD") continue; // criada automaticamente para cada GET
        registered.add(`${method} ${route.url.replace(/:(\w+)/g, "{$1}")}`);
      }
    });

    try {
      await app.ready();
      const res = await app.inject({ method: "GET", url: `${DOCS_PREFIX}/json` });
      assert.equal(res.statusCode, 200);
      const spec = res.json<Spec>();
      assert.match(spec.openapi, /^3\./);

      const documented = operations(spec);
      assert.deepEqual(
        new Set(documented.map((o) => `${o.method} ${o.path}`)),
        registered,
        "toda rota registrada precisa aparecer no Swagger",
      );

      for (const { method, path, op } of documented) {
        const name = `${method} ${path}`;
        assert.ok(op.tags?.length, `${name} sem tag`);
        assert.ok(op.summary, `${name} sem resumo`);
        assert.ok(
          Object.keys(op.responses).some((code) => code.startsWith("2")),
          `${name} sem resposta de sucesso documentada`,
        );
        if (op.security) assert.ok(op.responses["401"], `${name} exige login mas não documenta 401`);
      }
    } finally {
      await app.close();
    }
  });

  it("abre a página do Swagger UI", async () => {
    const app = testApp();
    try {
      let res = await app.inject({ method: "GET", url: DOCS_PREFIX });
      if (res.statusCode >= 300 && res.statusCode < 400) {
        res = await app.inject({ method: "GET", url: new URL(res.headers.location!, "http://x").pathname });
      }
      assert.equal(res.statusCode, 200);
      assert.match(String(res.headers["content-type"]), /text\/html/);
      assert.match(res.body, /swagger/i);
    } finally {
      await app.close();
    }
  });

  it("pode ser desligado (ex.: produção)", async () => {
    const app = testApp({ docs: false });
    try {
      const res = await app.inject({ method: "GET", url: `${DOCS_PREFIX}/json` });
      assert.equal(res.statusCode, 404);
    } finally {
      await app.close();
    }
  });

  it("toda rota responde do jeito que o Swagger documenta (testador de rotas)", async () => {
    const server = await startTestServer();
    const ajv = new Ajv({ strict: false, allErrors: true });
    addFormats(ajv);

    /** O status precisa estar documentado e o JSON precisa bater com o schema dele. */
    function assertMatchesDoc(name: string, op: Operation, status: number, body: unknown) {
      const doc = op.responses[String(status)];
      assert.ok(doc, `${name} respondeu ${status}, que não está documentado`);
      const schema = doc.content?.["application/json"]?.schema;
      if (!schema || status === 204) return;
      const validate = ajv.compile(schema);
      assert.ok(
        validate(body),
        `${name} (${status}) não bate com a doc: ${ajv.errorsText(validate.errors)}\n${JSON.stringify(body)}`,
      );
    }

    try {
      const spec = (await server.request("GET", `${DOCS_PREFIX}/json`)).body as Spec;
      // Cadastro antes do login (o exemplo do login é o usuário do exemplo do cadastro)
      // e logout por último.
      const rank = (path: string) =>
        path.endsWith("/register") ? 0 : path.endsWith("/logout") ? 2 : 1;
      const ops = operations(spec).sort((a, b) => rank(a.path) - rank(b.path));

      const adminToken = await server.registerUser("contrato_admin");
      const channels = await server.request("GET", "/api/chat/channels", { token: adminToken });
      const geral = channels.body.channels.find((c: { name: string }) => c.name === "geral");

      let n = 0;
      for (const { method, path: template, op } of ops) {
        const token = op.security ? await server.registerUser(`contrato_${n++}`) : undefined;

        let path = template;
        if (template.includes("{id}")) {
          let id = geral.id as string;
          if (template.startsWith("/api/auth/qr/")) {
            id = (await server.request("POST", "/api/auth/qr")).body.id;
            // Aprovar/recusar só depois de escanear.
            if (!template.endsWith("/scan")) {
              await server.request("POST", `/api/auth/qr/${id}/scan`, { token });
            }
          }
          path = template.replace("{id}", id);
        }

        const example = op.requestBody?.content["application/json"].schema.example;
        const name = `${method} ${template}`;

        // Caminho feliz, com os exemplos da documentação.
        const ok = await server.request(method, path, { token, body: example });
        assert.ok(ok.status < 300, `${name} com o exemplo da doc respondeu ${ok.status}: ${JSON.stringify(ok.body)}`);
        assertMatchesDoc(name, op, ok.status, ok.body);

        // Sem token, rota protegida responde 401 documentado.
        if (op.security) {
          const res = await server.request(method, path, { body: example });
          assert.equal(res.status, 401, `${name} sem token`);
          assertMatchesDoc(name, op, res.status, res.body);
        }

        // Corpo vazio é recusado com um erro documentado.
        if (op.requestBody) {
          const fresh = op.security ? await server.registerUser(`contrato_${n++}`) : undefined;
          const res = await server.request(method, path, { token: fresh, body: {} });
          assert.equal(res.status, 400, `${name} com corpo vazio`);
          assertMatchesDoc(name, op, res.status, res.body);
        }
      }
    } finally {
      await server.close();
    }
  });
});

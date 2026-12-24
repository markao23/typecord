# Backend — Fastify + Socket.IO

API HTTP (Fastify) e eventos em tempo real (Socket.IO) do typecord. Os dois rodam no **mesmo servidor e na mesma porta**.

Usuários, canais e mensagens do chat ficam no **MySQL**, com a senha salva só como hash (scrypt). Tokens de sessão e sessões de QR ainda ficam em memória: reiniciar o servidor desloga todo mundo.

## Como rodar

Crie um arquivo `.env` nesta pasta com as variáveis da [tabela abaixo](#variáveis-de-ambiente). Arquivos `.env*` não vão para o repositório.

```bash
docker compose up -d   # sobe o MySQL local
npm install
npm run db:migrate     # cria as tabelas (pode rodar quantas vezes quiser)
npm run dev            # http://localhost:3333
```

```bash
npm test               # testes (node:test); não precisam de MySQL
npm run typecheck
```

Para ter uma conta, cadastre-se em `POST /api/auth/register`.

## Variáveis de ambiente

Só `DB_USER` e `DB_NAME` são obrigatórias; as outras têm valor padrão. A última coluna mostra o valor para usar com o MySQL do `docker-compose.yml`.

| Variável | Padrão | Uso | Com o docker-compose |
| --- | --- | --- | --- |
| `NODE_ENV` | `development` | `development` liga os logs do Fastify | |
| `PORT` | `3333` | Porta HTTP e Socket.IO | |
| `HOST` | `0.0.0.0` | Interface de rede | |
| `FRONTEND_URL` | `http://localhost:5173` | CORS e base da URL codificada no QR | |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `3306` | Endereço do MySQL | padrão |
| `DB_USER` | — | Usuário do banco | `typecord` |
| `DB_PASSWORD` | vazio | Senha do banco | `typecord` |
| `DB_NAME` | — | Nome do banco | `typecord` |
| `DB_CONNECTION_LIMIT` | `10` | Tamanho do pool de conexões | |
| `API_DOCS` | ligado, menos em produção | `true`/`false`: liga o Swagger em `/api/docs` | |

Os testes (`npm test`) não usam o `.env`: `src/test/setup-env.ts` preenche o que o `env.ts` exige.

## Swagger (testar as rotas no navegador)

Com o backend rodando, abra **http://localhost:3333/api/docs** (ou `http://localhost:5173/api/docs`, pelo proxy do frontend). Lá ficam todas as rotas, com exemplos de corpo e de resposta, e o botão **Try it out** chama a rota de verdade.

Para as rotas com cadeado: rode `POST /api/auth/register` (ou `login`), copie o `token`, clique em **Authorize** e cole. Os eventos do Socket.IO estão descritos no topo da página. O JSON da especificação (OpenAPI 3) fica em `/api/docs/json`, para importar no Postman ou Insomnia.

A documentação sai dos mesmos schemas zod que validam as rotas (`fromZod` em `src/docs/openapi.ts`), e o `npm test` tem um **testador de rotas** (`src/docs/openapi.test.ts`) que:

* falha se existir rota sem documentação (sem tag, resumo ou respostas);
* chama todas as rotas documentadas com os exemplos do Swagger e confere que o status e o JSON de resposta batem com o que está documentado;
* confere os erros documentados: `401` sem token e `400` com corpo vazio.

Rota nova precisa de `schema` com `tags`, `summary` e `response`, senão o teste quebra.

Em produção o Swagger fica desligado por padrão; para ligar, use `API_DOCS=true`.

## Rotas HTTP

Todas ficam sob `/api`. Rotas marcadas com 🔒 exigem `Authorization: Bearer <token>`.

| Método | Rota | Resposta |
| --- | --- | --- |
| `GET` | `/api/health` | `200` ou `503` com `{ status, services: { database }, uptime, timestamp }` |
| `POST` | `/api/auth/register` | `201 { token, user }` · `400 { errors }` campos inválidos · `409` e-mail/username em uso |
| `POST` | `/api/auth/login` | `{ token, user }` · `401` se e-mail/senha não conferem |
| `GET` | `/api/auth/me` 🔒 | `{ user }` |
| `POST` | `/api/auth/logout` 🔒 | `204` (invalida o token) |
| `POST` | `/api/auth/qr` | `201 { id, secret, url, expiresAt }` |
| `POST` | `/api/auth/qr/:id/scan` 🔒 | `204` · `404` inválida/expirada · `409` já lida por outro usuário |
| `POST` | `/api/auth/qr/:id/approve` 🔒 | `204` · `404` · `409` se não foi lida por este usuário |
| `POST` | `/api/auth/qr/:id/deny` 🔒 | `204` · `404` · `409` |
| `GET` | `/api/chat/channels` 🔒 | `{ channels }` |
| `POST` | `/api/chat/channels` 🔒 | `201 { channel }` · `400` nome inválido · `409` nome em uso |
| `GET` | `/api/chat/channels/:id/messages` 🔒 | `{ messages }` · `404` canal não existe |
| `POST` | `/api/chat/channels/:id/messages` 🔒 | `201 { message }` · `400` vazia/longa · `404` |

### Cadastro e login

`POST /api/auth/register` recebe `{ username, email, password }`:

- `username`: 2 a 32 caracteres, só letras, números, `_` e `.` (salvo em minúsculas)
- `email`: e-mail válido (salvo em minúsculas)
- `password`: 8 a 128 caracteres

A senha nunca é salva: o banco guarda `scrypt$N$r$p$<salt>$<hash>`, com um salt aleatório por usuário (`src/modules/auth/password.ts`). No login, e-mail inexistente e senha errada dão a mesma resposta (`401`), no mesmo tempo, para não revelar quais e-mails estão cadastrados.

## Login por QR Code

1. A **tela de login** chama `POST /api/auth/qr`, mostra `url` como QR Code e, no Socket.IO, emite `qr:subscribe` com `{ id, secret }`. O `secret` nunca vai no QR: sem ele ninguém escuta a sessão (e, portanto, ninguém recebe o token).
2. O **dispositivo logado** abre a URL e chama `scan` → a tela de login recebe `qr:scanned` com `{ user: { username, email } }`.
3. O dispositivo chama `approve` → a tela recebe `qr:approved` com `{ token, user }`, um token **novo emitido pelo servidor**. Ou chama `deny` → `qr:denied`.

A sessão vale 2 minutos para ser lida e mais 2 minutos para ser confirmada; ao vencer, a tela recebe `qr:expired`. Cada sessão só pode ser aprovada uma vez.

### Eventos Socket.IO

| Direção | Evento | Payload |
| --- | --- | --- |
| cliente → servidor | `qr:subscribe` | `{ id, secret }`, ack `{ ok: true }` ou `{ ok: false, error }` |
| servidor → cliente | `qr:scanned` | `{ user: { username, email } }` |
| servidor → cliente | `qr:approved` | `{ token, user }` |
| servidor → cliente | `qr:denied` | — |
| servidor → cliente | `qr:expired` | — |

## Chat

Canais de texto (como no Discord), com histórico no MySQL e mensagens em tempo real.

- **Enviar** é por HTTP (`POST /api/chat/channels/:id/messages` com `{ content }`), que devolve erros claros (`400`, `404`). O texto vai de 1 a 2000 caracteres, sem espaços nas pontas.
- **Receber** é pelo Socket.IO: conecte com o token de login, `io(url, { auth: { token } })`. Todo socket logado recebe as mensagens de todos os canais (o frontend usa isso para marcar canais não lidos). Socket sem token continua aceito, mas não recebe nada do chat (é o caso da tela de login com QR). Socket com token inválido é recusado com o erro `unauthorized`.
- **Histórico**: `GET /api/chat/channels/:id/messages` devolve as 50 mensagens mais recentes em ordem cronológica. Para carregar as anteriores, passe `?before=<id da mais antiga>` (e `&limit=` de 1 a 100). O `id` das mensagens é sequencial.
- **Canais**: o nome é normalizado como no Discord (`Jogos Online` → `jogos-online`): 1 a 32 caracteres, letras, números, `-` e `_`. A migration cria o canal `#geral`.

Formato de uma mensagem:

```json
{
  "id": "42",
  "channelId": "6f1c…",
  "content": "olá!",
  "createdAt": "2026-12-18T13:40:30.739Z",
  "author": { "id": "a1b2…", "username": "matheus" }
}
```

| Direção | Evento | Payload |
| --- | --- | --- |
| servidor → cliente | `chat:message` | mensagem (formato acima) |
| servidor → cliente | `chat:channel-created` | `{ id, name, createdAt }` |

Os tipos ficam em `src/realtime/socket.ts`.

## Estrutura

```text
src/
├── app.ts                    # Monta Fastify, Socket.IO, serviços e rotas
├── server.ts                 # Sobe o servidor
├── env.ts                    # Variáveis de ambiente validadas com zod
├── lib/mysql.ts              # Pool de conexões do MySQL
├── db/                       # Schema e `npm run db:migrate`
├── realtime/socket.ts        # Servidor Socket.IO e tipos dos eventos
├── docs/                     # Swagger (OpenAPI) e o teste de contrato das rotas
├── routes/health.ts
├── modules/
│   ├── auth/                 # Cadastro, login, hash de senha, tokens, requireAuth
│   ├── users/                # Repositório de usuários (MySQL)
│   ├── chat/                 # Canais e mensagens: repositório, serviço, rotas e eventos
│   └── qr-login/             # Sessões QR: serviço, rotas HTTP e eventos
└── test/                     # Servidor de teste, cliente Socket.IO, repositórios em memória
```

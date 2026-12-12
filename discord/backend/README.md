# Backend — Fastify + Socket.IO

API HTTP (Fastify) e eventos em tempo real (Socket.IO) do typecord. Os dois rodam no **mesmo servidor e na mesma porta**.

> Ainda não há banco de dados: usuários, tokens e sessões de QR ficam em memória e somem ao reiniciar. `AuthService` e `QrLoginService` são os únicos pontos que mudam quando o banco entrar.

## Como rodar

```bash
cp .env.example .env   # opcional: todas as variáveis têm valor padrão
npm install
npm run dev            # http://localhost:3333
npm test               # testes (node:test)
npm run typecheck
```

Fora de produção é criado o usuário `admin@discord.com` / `123456` (o mesmo do mock do frontend).

## Variáveis de ambiente

| Variável | Padrão | Uso |
| --- | --- | --- |
| `NODE_ENV` | `development` | `production` desativa o usuário de desenvolvimento |
| `PORT` | `3333` | Porta HTTP e Socket.IO |
| `HOST` | `0.0.0.0` | Interface de rede |
| `FRONTEND_URL` | `http://localhost:5173` | CORS e base da URL codificada no QR |

## Rotas HTTP

Rotas marcadas com 🔒 exigem `Authorization: Bearer <token>`.

| Método | Rota | Resposta |
| --- | --- | --- |
| `GET` | `/health` | `{ status, uptime, timestamp }` |
| `POST` | `/auth/login` | `{ token, user }` · `401` se e-mail/senha não conferem |
| `GET` | `/auth/me` 🔒 | `{ user }` |
| `POST` | `/auth/logout` 🔒 | `204` (invalida o token) |
| `POST` | `/auth/qr` | `201 { id, secret, url, expiresAt }` |
| `POST` | `/auth/qr/:id/scan` 🔒 | `204` · `404` inválida/expirada · `409` já lida por outro usuário |
| `POST` | `/auth/qr/:id/approve` 🔒 | `204` · `404` · `409` se não foi lida por este usuário |
| `POST` | `/auth/qr/:id/deny` 🔒 | `204` · `404` · `409` |

## Login por QR Code

1. A **tela de login** chama `POST /auth/qr`, mostra `url` como QR Code e, no Socket.IO, emite `qr:subscribe` com `{ id, secret }`. O `secret` nunca vai no QR: sem ele ninguém escuta a sessão (e, portanto, ninguém recebe o token).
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

Os tipos ficam em `src/realtime/socket.ts`.

## Estrutura

```text
src/
├── app.ts                    # Monta Fastify, Socket.IO, serviços e rotas
├── server.ts                 # Sobe o servidor
├── env.ts                    # Variáveis de ambiente validadas com zod
├── realtime/socket.ts        # Servidor Socket.IO e tipos dos eventos
├── routes/health.ts
├── modules/
│   ├── auth/                 # Login, tokens, middleware requireAuth
│   └── qr-login/             # Sessões QR: serviço, rotas HTTP e eventos
└── test/helpers.ts           # Servidor de teste + cliente Socket.IO
```

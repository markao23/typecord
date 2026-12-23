---

# Arquitetura do Sistema

O projeto adota uma estrutura de **monorepo** separando o cliente (`discord/frontend`) e a API/Realtime (`discord/backend`), mantendo contratos claros entre a camada HTTP e a camada WebSocket.

---

## Visão Geral do Backend (`discord/backend`)

O servidor é construído sobre o **Fastify** compartilhando a mesma instância HTTP com o **Socket.IO**, evitando o gerenciamento de múltiplas portas em produção.

* **Rotas HTTP:** Todas registradas sob o prefixo global `/api` (ex.: `/api/health`, `/api/auth/*`, `/api/channels`).
* **Realtime (WebSockets):** Exposto em `/socket.io`, com autenticação de socket compartilhando o mesmo `AuthService` da API REST.
* **Tratamento Global de Erros:** Erros `4xx` retornam feedback controlado ao cliente; erros `5xx` são registrados no logger estruturado (Pino/Axiom) sem vazar stack traces ou detalhes internos do banco.

---

## Oganização Modular

```text
discord/backend/src/
├── app.ts                 # Fábrica da aplicação (buildApp) com injeção de dependências
├── env.ts                 # Validação e tipagem de variáveis de ambiente
├── lib/
│   └── mysql.ts           # Pool de conexões MySQL com keep-alive e SSL condicional
├── realtime/
│   └── socket.ts          # Instância do Socket.IO e middleware de autenticação
├── routes/
│   └── health.ts          # Rota GET /health (exposta em /api/health)
└── modules/
    ├── auth/              # Serviço e rotas de autenticação
    ├── qr-login/          # Fluxo de login por QR Code (HTTP + eventos Socket.IO + TTL)
    ├── users/             # Interface UserRepository e implementação MySQL
    └── chat/              # Serviço, rotas, repositório MySQL e eventos de chat em tempo real
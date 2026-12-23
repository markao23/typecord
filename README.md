# TypeCord - Recriação Full-Stack do Ecossistema Discord
Uma recriação moderna , escalavel e orientada a tempo real do sistema do discord com foco em arquitetura limpa,
comunicação bilateral de baisa latencia onservalidade em produção e praticas profissionais de DevOps.

![Node.js](https://img.shields.io/badge/Node.js-20%2B-339933?logo=node.js&logoColor=white)
![Typescript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-HTTP%20%2B%20Pino-000000?logo=fastify&logoColor=white)
![Socket.io](https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socket.io&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-Aiven%20Cloud-4479A1?logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Render-2496ED?logo=docker&logoColor=white)

----
## Indice de Documentação (`docs/`)
Para manter o repositorio organizado e facil de navegar, a documentação técnica está dividida por domínios

| Documento | Descrição |
| :--- | :--- |
| **[Arquitetura do Sistema](/discord/docs/architecture.md)** | Estrutura do monorepo , modulos do backend, padrão Repository, HTTP (`/api`) + WebSocket (`/socket.io`). |
| **[DevOps, Infra & Observabilidade](/discord/docs/devops.md)** | Containerização com Doker, deploy no render, MySQL gerenciado no Aiven (SSL/TLS) e monitoramento de logs com Axiom + Pino|
| **[Guia de Contribuição, Commits & PRs](/discord/docs/contributing.md)** | Fluxo de branches, padrão Coventional commits, template de PRs e criterios de revisão |
| **[Rodmap & Futuro do App](/discord/docs/rodmap.md)** | Funcionalidade atuais, proximos marcos (levesa, upload de aequivos fotos videos grandes gratuitos, blocos de codigo com execução direta no chat, e um diff nativo)
---
## Stack Tecnológica

* **Backend (`discord/backend`):** Node.js 20, TypeScript, Fastify, Socket.IO, Pino.
* **Frontend (`discord/frontend`):** SPA moderna (Vite / porta `5173` em desenvolvimento).
* **Banco de Dados:** MySQL com pool de conexões (`mysql2`) e suporte condicional a SSL/TLS + certificado CA.
* **Infraestrutura & Cloud:** Docker (multi-ambiente), Render (Web Service) e Aiven (MySQL gerenciado).
* **Observabilidade:** Logs estruturados em JSON via Pino integrados à API do Axiom (`@axiomhq/pino`).

---

## Funcionalidades Implementadas

* **Autenticação completa:** Registro, login tradicional e resolução de tokens para HTTP e WebSockets.
* **QR Code Login em tempo real:** Autenticação estilo Discord via sessão temporária com TTL e eventos Socket.IO.
* **Chat em tempo real:** Canais e envio/recebimento instantâneo de mensagens sincronizadas via WebSocket.
* **Health Check de Produção:** Endpoint `GET /api/health` validando disponibilidade da API e conectividade com o MySQL.
* **Testabilidade nativa:** Injeção de dependências no `buildApp()` permitindo rodar testes com repositórios em memória sem depender do MySQL.

---

## Como Rodar Localmente

### Pré-requisitos
* Node.js 20+
* Docker e Docker Compose (ou uma instância MySQL local)

### 1. Clone o repositório
```bash
git clone https://github.com/markao23/typecord.git
cd typecord
# DevOps, SRE, Infrestrutura & Observabilidade 

esse documento define a arquitetura de produção, os padrões de containerização, o pipeline de CI/CD, a 
estrategia de segurança os indicadores de confiabilidade 
(SLIs/SLOs) e os procedimentos de resposta a incidentes (Runbooks) do 
**TypeCord**

---

## 1. Topografia de Produção (Atual vs. Escala) 

### Arquitetura Atual (Produção - Single-Region)
```text
                [Internet / Cliente]
                         |
                         |
            HTTPS (REST) / WSS (Socket.io)
                         ▼
            [Coudflare / Render Edge Proxy]
            (Terminação TLS, DDoS L3/L4, Roteamento)
                         |
                         ▼
            ┌───────────────────────────────────┐     
            |  Render Web Service(Container)    |
            |  ┌─────────────┐ ┌─────────────┐  |
            |  | Fastify API | |  Scket.io   |  |
            |  |  (/api/*)   | | (/socket.io)|  |
            |  └──────┬──────┘ └──────┬──────┘  | 
            |         └───────┬───────┘         |
            |         Pino Logger (JSON)        |
            └────────┬───────────────┬──────────┘    
                     |               | 
        MySQL over TLS (CA Cert)  HTTPS Batch (Async)
                     ▼               ▼
            ┌────────────────┐ ┌───────────────┐
            │  Aiven MySQL   │ │  Axiom Cloud  │
            │ (Managed DB)   │ │(Log Analytics)│
            └────────────────┘ └───────────────┘
```
----
## Arquitetura Alvo (Escala Horizontal -- Modelo discord)
Quando o volume de conexões simultaneas utrapassar o limite de uma unica instancia, a topologia evolui sem rescrever a regra de negosio

* Camada WebSockets Stateless: Multiplas réplicas do container atras de um **Load Balancer com Sticky + Redis Pub/Sub Adapter** no Socket.io pra um bordcast entre nós
* Read Replicas no MySQL: Separação do trafego de escrita (Primary) e leitura de historico de canais (Replicas)
* Object Storage  + CDN: Midias, avatares e anexos desaclopadas da API via Cloudflare R2/ AWS S3.
---

---
## 2. Containerzação & Hardening (Docker)

Em produção, o container segue praticas de imagem minima, build deterministicos e principios do menor provilégio (Multi-Stage Build)

1 - *Stage `builder`*: Instala todas as depedencias (`npm ci`), compila o Typescript (`npm run build`) e descarta ferramentas de compilação na etapa seguinte <br> 

2 - *Stage `runner`*: BAseado em `Node:20-alpine`, contem apenas `node_modules/` de produção (`npm ci --omit=dev`) e a pasta `dist/`.<br>

3 - *Usuario não root*: O processo Node.js roda sob o usuário node (nunca root), reduzindo a superfície de ataque em caso de comprometimento do container.<br>

4 - *Graceful Shutdown*: O container trata sinais SIGTERM e SIGINT (`enviados pelo Render durante deploys`) via hook preClose do Fastify, drenando requisições HTTP em andamento, encerrando sessões de QR Code e desconectando sockets antes de finalizar o processo.
---

---
## 3. Pipelie de CI/CD & Estrtegia de Deploys

O fluxo de entrega contínua segue o modelo Trunk-Based / Branch Protection integrado ao GitHub Actions e Render:
```text
[Push / PR] ──▶ [CI: GitHub Actions] ──▶ [Merge na Main] ──▶ [CD: Render]
                   ├─ Typecheck (tsc)                          ├─ Docker Build
                   ├─ Unit & Integration Tests                 |- Zero-Downtime Swap
                   ├─ Security Audit (npm audit)               └─ Health Check(/api/health)
                   └─ Docker Build Validation

```

## Portões de Qualidade (Quality Gates)
 * Zero-Downtime Deploy: O Render só redireciona o tráfego para o novo container após o endpoint GET /api/health responder HTTP 200 OK confirmando que o Fastify subiu e o pool do MySQL respondeu ao ping.

 * Rollback Imediato: Caso o novo deploy falhe no Health Check ou apresente pico de erros 5xx no Axiom, o rollback para a imagem anterior é feito em 1 clique no painel do Render (ou via git revert na branch monitorada).

---
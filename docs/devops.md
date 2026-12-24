# DevOps, SRE, Infraestrutura & Observabilidade

Este documento define a arquitetura de produção, os padrões de containerização, o pipeline de CI/CD, a estratégia de segurança, os indicadores de confiabilidade (SLIs/SLOs) e os procedimentos de resposta a incidentes (runbooks) do **typecord**.

> Itens marcados com ⚠️ são lacunas conhecidas. A seção [9. Débitos técnicos](#9-débitos-técnicos-de-infraestrutura) lista o que falta, em ordem de prioridade.

---

## Sumário

1. [Topologia de produção](#1-topologia-de-produção)
2. [Ambientes e variáveis](#2-ambientes-e-variáveis)
3. [Containers (Docker)](#3-containers-docker)
4. [CI: GitHub Actions](#4-ci-github-actions)
5. [CD: deploy e rollback](#5-cd-deploy-e-rollback)
6. [Segurança](#6-segurança)
7. [Observabilidade, SLIs e SLOs](#7-observabilidade-slis-e-slos)
8. [Runbooks (resposta a incidentes)](#8-runbooks-resposta-a-incidentes)
9. [Débitos técnicos de infraestrutura](#9-débitos-técnicos-de-infraestrutura)

---

## 1. Topologia de produção

### Arquitetura atual (single-region)

```text
                     [Navegador / celular]
                       |                 |
              HTTPS (site)        HTTPS (/api) + WSS (/socket.io)
                       ▼                 ▼
        ┌──────────────────────┐   ┌───────────────────────────────────┐
        │ Cloudflare Workers   │   │ Render (borda: TLS, proxy)        │
        │ site estático (Vite) │   │ typecord-h907.onrender.com        │
        │ VITE_API_URL ───────────▶│ ┌─────────────┐ ┌─────────────┐   │
        └──────────────────────┘   │ │ Fastify API │ │  Socket.IO  │   │
                                   │ │  (/api/*)   │ │ (/socket.io)│   │
                                   │ └──────┬──────┘ └──────┬──────┘   │
                                   │        └───────┬───────┘          │
                                   │    Pino Logger (JSON, stdout)     │
                                   └────────┬───────────────┬──────────┘
                                            │               │
                                 MySQL sobre TLS     HTTPS em lote (assíncrono)
                                            ▼               ▼
                                   ┌────────────────┐ ┌───────────────┐
                                   │  Aiven MySQL   │ │  Axiom Cloud  │
                                   │ (banco gerid.) │ │ (logs)        │
                                   └────────────────┘ └───────────────┘
```

* O **site** e a **API** ficam em domínios diferentes. O site descobre a API pelo `VITE_API_URL`, embutido no JavaScript no momento do build, e usa esse endereço tanto para o HTTP quanto para o Socket.IO.
* A API e o Socket.IO compartilham **o mesmo processo e a mesma porta**.
* ⚠️ **Estado em memória:** tokens de login e sessões de QR ficam na memória do processo. Reiniciar o backend desloga todo mundo, e **não dá para rodar mais de uma instância** até esses dados irem para o banco ou para o Redis (ver seção 9).

### Arquitetura alvo (escala horizontal)

Quando o volume de conexões simultâneas passar do limite de uma instância, a topologia evolui sem reescrever a regra de negócio:

* **Sessões fora do processo (pré-requisito):** tokens e sessões de QR no MySQL ou no Redis, para qualquer réplica reconhecer qualquer usuário.
* **WebSockets em várias réplicas:** load balancer com *sticky sessions* + **Redis Adapter** do Socket.IO, para um evento emitido numa réplica chegar aos clientes conectados nas outras.
* **Réplicas de leitura no MySQL:** escrita no primário; leitura do histórico de canais nas réplicas.
* **Object storage + CDN:** mídias, avatares e anexos fora da API (Cloudflare R2 ou AWS S3).

---

## 2. Ambientes e variáveis

| Ambiente | Site | API | Banco |
| --- | --- | --- | --- |
| Desenvolvimento | `npm run dev` (Vite, porta 5173) | `npm run dev` (porta 3333) | MySQL do `docker-compose.yml` |
| CI | build e imagem Docker | testes em memória + imagem Docker | MySQL temporário (service do GitHub Actions) |
| Produção | Cloudflare Workers | Render | Aiven |

Nenhum `.env` vai para o Git (nem exemplo). Em produção, as variáveis ficam no painel de cada serviço.

### Backend (`discord/backend`)

| Variável | Obrigatória | Padrão | Uso |
| --- | --- | --- | --- |
| `NODE_ENV` | | `development` | `production` no Render (a imagem Docker já define) |
| `PORT` / `HOST` | | `3333` / `0.0.0.0` | O Render injeta `PORT` |
| `FRONTEND_URL` | em produção | `http://localhost:5173` | Origem liberada no CORS do HTTP e do Socket.IO. **Precisa ser o domínio do site.** |
| `DB_HOST` / `DB_PORT` | em produção | `127.0.0.1` / `3306` | Endereço do MySQL |
| `DB_USER` / `DB_NAME` | ✅ | — | Credenciais do banco (o app não sobe sem elas) |
| `DB_PASSWORD` | em produção | vazio | Senha do banco |
| `DB_CONNECTION_LIMIT` | | `10` | Tamanho do pool |
| `DB_SSL` | em produção | — | `true` liga TLS no MySQL |
| `DB_CA_CERT` | em produção | — | Certificado CA da Aiven (conteúdo PEM). Sem ele, o TLS não valida o servidor ⚠️ |
| `AXIOM_TOKEN` / `AXIOM_DATASET` | | — | Com as duas, os logs vão também para o Axiom |
| `LOG_LEVEL` | | `info` | `debug`, `info`, `warn`, `error` |
| `API_DOCS` | | ligado fora de produção | `true` liga o Swagger em `/api/docs` em produção |

As variáveis principais são validadas na subida (`src/env.ts`). Se alguma estiver inválida, o processo sai com `Variáveis de ambiente inválidas`, e o deploy falha antes de receber tráfego.

### Frontend (`discord/frontend`)

| Variável | Quando | Uso |
| --- | --- | --- |
| `VITE_API_URL` | **build** de produção | URL do backend (ex.: `https://typecord-h907.onrender.com`). Vazia = mesmo domínio do site. |
| `BACKEND_URL` | `npm run dev` | Para onde o proxy do Vite manda `/api` e `/socket.io`. ⚠️ Hoje o padrão é o backend de **produção** (ver seção 9). |

---

## 3. Containers (Docker)

### Backend: `discord/backend/Dockerfile`

Build em dois estágios (*multi-stage*):

1. **`build`:** instala todas as dependências, compila o TypeScript (`tsconfig.build.json`, que deixa os testes de fora) e remove as dependências de desenvolvimento (`npm prune --omit=dev`).
2. **`runtime`** (`node:24-alpine`): leva só `dist/`, `node_modules` de produção e `package.json`.

Endurecimento (*hardening*):

* **Usuário não root:** o processo roda como `node` (uid 1000). A CI falha se rodar como root.
* **`CMD ["node", "dist/server.js"]`, sem `npm start`:** o `npm` não repassa sinais. Com `node` direto, o SIGTERM do deploy chega ao processo.
* **Graceful shutdown** (`src/server.ts`): no SIGTERM/SIGINT o servidor para de aceitar conexões, termina as requisições em andamento, encerra as sessões de QR, desconecta os sockets (hook `preClose`) e fecha o pool do MySQL. Se passar de 10 s, sai à força. A CI confere que o container para com código 0.
* **`HEALTHCHECK`** em `/api/health`: o container fica *unhealthy* se o MySQL não responder.
* **Instalação:** usa `npm ci` (versões exatas) quando existe `package-lock.json`, e `npm install` quando não existe. ⚠️ Hoje o lockfile não é versionado (ver seção 9).

```bash
cd discord/backend
docker build -t typecord-backend .
docker run --rm --env-file .env typecord-backend node dist/db/migrate.js   # migration
docker run --env-file .env -p 3333:3333 typecord-backend
```

### Frontend: `discord/frontend/Dockerfile`

Usado para rodar o site fora do Cloudflare (ex.: testar a build de produção, ou outro provedor):

1. **`build`:** `npm run build` com o `VITE_API_URL` recebido por `--build-arg`.
2. **`runtime`:** `nginx-unprivileged` (sem root, porta 8080) com `nginx.conf`. Toda rota do React Router (`/login`, `/channels/...`) devolve o `index.html`; os arquivos de `/assets/` (com hash no nome) ficam em cache por 1 ano.

```bash
cd discord/frontend
docker build --build-arg VITE_API_URL=http://localhost:3333 -t typecord-frontend .
docker run -p 8080:8080 typecord-frontend
```

### Desenvolvimento local

O `discord/backend/docker-compose.yml` sobe o MySQL (porta `DB_PORT`, padrão 3307) e, opcionalmente, o backend em container. Os valores vêm do `.env` local. Passo a passo nos READMEs do backend e do frontend.

---

## 4. CI: GitHub Actions

Arquivo: `.github/workflows/ci.yml`. Roda em **todo PR** e em todo push na `main`. Um push novo no mesmo PR cancela a execução anterior.

```text
[Push / PR] ──▶ Backend ─── tipos (tsc) ── testes (node:test) ── build ── npm audit
           ├─▶ Frontend ── lint (eslint) ── build (tsc + Vite) ── npm audit
           └─▶ Docker ──── imagem do backend ── migration num MySQL real ── /api/health = 200
                        ├─ não roda como root ── SIGTERM encerra com código 0
                        └─ imagem do frontend ── rota do React Router devolve o site
```

| Job | Falha quando |
| --- | --- |
| **Backend** | erro de tipo; qualquer teste falha, incluindo o **testador de rotas do Swagger**, que reprova rota sem documentação ou resposta diferente da documentada; build quebra; vulnerabilidade **alta ou crítica** em dependência de produção |
| **Frontend** | erro de lint ou de tipo; build do Vite quebra; vulnerabilidade alta ou crítica |
| **Docker** | imagem não builda; migration falha; API não fica saudável com MySQL real; container roda como root; não encerra limpo no SIGTERM; nginx não serve as rotas do SPA |

**Dependabot** (`.github/dependabot.yml`): PRs semanais de atualização das dependências npm (minor e patch agrupados por projeto) e mensais das GitHub Actions e das imagens base do Docker. Cada PR passa pela mesma CI.

### Proteção da `main` (configurar no GitHub)

*Settings → Branches → Add rule* para `main`:

* ✅ Require a pull request before merging
* ✅ Require status checks to pass: **Backend (tipos, testes, build, audit)**, **Frontend (lint, build, audit)**, **Docker (imagens de produção)**
* ✅ Require branches to be up to date before merging

Assim, nada entra na `main` (e, portanto, em produção) sem passar pela CI.

---

## 5. CD: deploy e rollback

```text
[Merge na main] ──▶ Render (backend)                    ──▶ Cloudflare Workers (site)
                     ├─ docker build (Dockerfile)            ├─ npm run build (VITE_API_URL)
                     ├─ migration (node dist/db/migrate.js)  └─ publica dist/
                     ├─ health check /api/health = 200
                     └─ troca o container sem downtime
```

### Render (backend): configuração

| Campo | Valor |
| --- | --- |
| Runtime | **Docker** |
| Root directory | `discord/backend` |
| Dockerfile path | `./Dockerfile` |
| Health check path | `/api/health` |
| Pre-deploy command | `node dist/db/migrate.js` |
| Auto-deploy | a cada commit na `main` |
| Variáveis | seção 2 (`NODE_ENV`, `FRONTEND_URL`, `DB_*`, `DB_SSL`, `DB_CA_CERT`, `AXIOM_*`) |

* **Migrations:** o schema é idempotente (`CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE`), então rodar a cada deploy é seguro. O *pre-deploy command* só existe nos planos pagos do Render. No plano gratuito, use como *Docker command*: `sh -c "node dist/db/migrate.js && exec node dist/server.js"`. O `exec` mantém o SIGTERM chegando ao Node.
* **Zero downtime:** o Render só manda tráfego para o container novo depois que `GET /api/health` responde `200`, o que confirma que o Fastify subiu e o MySQL respondeu ao ping. Se o health check falhar, o container antigo continua no ar.

### Cloudflare Workers (site): configuração

O site é publicado pelo **Workers Builds** (integração do Cloudflare com o GitHub, check `Workers Builds: typecord` nos PRs). A configuração fica no painel do Cloudflare, em *Workers → typecord → Settings → Build*:

| Campo | Valor |
| --- | --- |
| Root directory | `discord/frontend` |
| Build command | `npm run build` |
| Variável de build | `VITE_API_URL=https://typecord-h907.onrender.com` |
| Assets | pasta `dist`, com `not_found_handling = "single-page-application"` |

O `not_found_handling = "single-page-application"` faz o Worker devolver o `index.html` em rotas do React Router (`/login`, `/channels/...`). Sem ele, recarregar a página numa dessas rotas dá 404.

⚠️ O build do Cloudflare **falha em todo PR** (inclusive no #32) e passa na `main`. O motivo só aparece no log do painel do Cloudflare. Provavelmente é a configuração de builds de branches que não são a de produção (*non-production branch builds*).

### Rollback

1. **Mais rápido:** no Render, *Events → deploy anterior → Rollback*. No Cloudflare, *Workers → typecord → Deployments → versão anterior → Rollback*.
2. **Definitivo:** `git revert <commit>` num PR. A CI valida e o merge faz o deploy da versão corrigida.

As migrations só adicionam (nunca removem colunas ou tabelas), então voltar o código não exige voltar o banco.

---

## 6. Segurança

| Camada | Medida |
| --- | --- |
| Segredos | Só no painel do Render e do Cloudflare. Nenhum `.env*` no Git (está no `.gitignore`); `.dockerignore` impede que entrem na imagem. |
| Senhas | Hash com **scrypt** e salt por usuário; o hash nunca sai da API. |
| Logs | Os serializers do Pino registram só método, URL, host, IP, origem e status: **nunca** headers (`Authorization`) nem corpo (senhas). |
| Erros | Erros 5xx respondem `Erro interno do servidor.`, sem stack trace nem detalhe do banco. |
| CORS | HTTP e Socket.IO aceitam apenas a origem `FRONTEND_URL`. |
| Socket.IO | Token inválido é recusado na conexão (`unauthorized`); eventos de chat só vão para sockets autenticados. |
| Banco | TLS (`DB_SSL=true`). Com `DB_CA_CERT`, o certificado do servidor é validado. ⚠️ Sem o CA, a conexão é cifrada, mas aceita qualquer certificado. |
| Containers | Imagens mínimas (alpine), usuário não root, só dependências de produção. |
| Dependências | `npm audit` na CI (falha com vulnerabilidade alta) + Dependabot. |
| Swagger | Desligado em produção por padrão (`API_DOCS`). |
| ⚠️ Brute force | Ainda não há *rate limit* em `/api/auth/login` (ver seção 9). |

---

## 7. Observabilidade, SLIs e SLOs

### Logs

* Fastify + **Pino**, em JSON, no stdout (painel do Render) e no **Axiom** quando `AXIOM_TOKEN` e `AXIOM_DATASET` estão definidos.
* Cada requisição gera `incoming request` e `request completed`, este com `res.statusCode` e `responseTime` (ms).
* Rotas inexistentes geram `warn` com `event: "route_not_found"`.
* Erros 5xx geram `error` com a stack (só no log, nunca na resposta).

### Health check

`GET /api/health` → `200` com o banco no ar, `503` se o ping no MySQL falhar. Usado pelo Render no deploy e pelo `HEALTHCHECK` do container.

### SLIs e SLOs

| SLI (o que medir) | Como medir | SLO (meta, janela de 30 dias) |
| --- | --- | --- |
| **Disponibilidade:** % de checagens de `/api/health` com `200` | Monitor externo a cada 1 min (UptimeRobot, Better Stack etc.) | **99,5%** (~3,6 h fora do ar por mês) |
| **Erros:** % de respostas 5xx sobre o total | Axiom | **< 1%** |
| **Latência HTTP:** p95 de `responseTime` | Axiom | **< 300 ms** |
| **Tempo real:** mensagem enviada → recebida por outro usuário | Teste e2e (medido em ~120–360 ms) | p95 **< 1 s** |

Consultas no Axiom (APL), dataset `render-backend-logs`:

```kusto
// Taxa de erros 5xx a cada 5 minutos
['render-backend-logs']
| where isnotnull(['res.statusCode'])
| summarize total = count(), erros = countif(['res.statusCode'] >= 500) by bin(_time, 5m)
| extend taxa = 100.0 * erros / total

// Latência p95 por rota
['render-backend-logs']
| where msg == "request completed"
| summarize p95 = percentile(responseTime, 95) by ['req.url']
```

**Alertas sugeridos** (monitor do Axiom ou do serviço de uptime):

* `/api/health` fora do ar por **3 checagens seguidas** → avisar o time (Discord ou e-mail).
* Taxa de 5xx **> 5% por 10 min**.
* p95 **> 1 s por 15 min**.

> ⚠️ No plano gratuito, o Render desliga o serviço após 15 min sem tráfego, e a primeira requisição seguinte demora ~1 min. Com isso, o SLO de 99,5% só é realista num plano pago ou com um monitor fazendo ping a cada poucos minutos.

---

## 8. Runbooks (resposta a incidentes)

Formato: **sintoma → diagnóstico → ação**. Depois de resolver, registre o incidente (o que houve, impacto, causa, como evitar) numa issue com a label `incidente`.

### 8.1 `/api/health` responde `503` (`database: "down"`)

**Sintoma:** login e chat falham; o health mostra o banco `down`; aparece `[MySQL] Falha ao conectar` nos logs.

1. No **console da Aiven**: o serviço está *Running*? No plano gratuito, ele pode ser desligado por inatividade; nesse caso, ligue de novo.
2. Credenciais: `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` e `DB_NAME` no Render batem com a Aiven? Se a senha foi trocada, atualize a variável e faça redeploy.
3. TLS: `DB_SSL=true` e `DB_CA_CERT` com o certificado atual da Aiven.
4. Rede: se a Aiven tiver lista de IPs permitidos, os IPs de saída do Render precisam estar nela.
5. Teste direto: `mysql -h <host> -P <porta> -u <user> -p --ssl-mode=REQUIRED`.
6. Erro `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED` nos logs: o MySQL 8 pede a chave RSA para autenticar sem TLS. Ligue `DB_SSL=true`.

### 8.2 Deploy falha no health check

1. **Logs do deploy no Render.** `Variáveis de ambiente inválidas` significa variável faltando ou com formato errado (seção 2). Erro de MySQL: siga o 8.1.
2. O container antigo continua no ar (não há downtime). Corrija a variável e faça *Manual deploy*, ou reverta o commit (seção 5).

### 8.3 Chat não atualiza em tempo real em produção (precisa recarregar a página)

1. No navegador, abra *DevTools → Network → WS*: o Socket.IO conecta em `wss://<backend>/socket.io`?
2. Se tentar conectar no domínio do site: o `VITE_API_URL` não estava definido no **build** do Cloudflare Workers. Defina e refaça o build.
3. Se aparecer erro de CORS: `FRONTEND_URL` no Render precisa ser exatamente a origem do site (com `https://`, sem barra no final).
4. Se o erro for `unauthorized`: o token não vale mais (ver 8.4).

### 8.4 Todo mundo foi deslogado

**Esperado** depois de qualquer reinício ou deploy do backend: os tokens ficam em memória (seção 9). Basta entrar de novo. Se acontecer sem deploy, procure reinícios no Render (falta de memória, crash) nos logs e em *Metrics*.

### 8.5 Primeira requisição demora ~1 minuto

O Render gratuito estava dormindo (seção 7). Não é incidente. Se incomodar, migre para um plano pago ou configure um monitor que faça ping no `/api/health`.

### 8.6 Pico de erros 5xx

1. No Axiom: filtre `level >= 50` (erro) e agrupe por `err.message`.
2. Se começou junto com um deploy: **rollback primeiro** (seção 5), investigue depois.
3. Se não: confira o banco (8.1) e o uso de memória e CPU no Render.

---

## 9. Débitos técnicos de infraestrutura

Em ordem de prioridade:

1. **Sessões em memória.** Tokens e sessões de QR somem a cada deploy e impedem ter mais de uma instância. Mover para uma tabela `sessions` no MySQL (ou para o Redis) resolve os dois problemas.
2. **Rate limit no login e no cadastro** (`@fastify/rate-limit`), contra força bruta.
3. **Versionar o `package-lock.json`.** Sem ele, cada build pode instalar versões diferentes das dependências (o `npm ci` e o build determinístico dependem disso). O Dockerfile e a CI já funcionam com ou sem o lockfile, então basta tirar o `package-lock.json` do `.gitignore` e commitar.
4. **Proxy de desenvolvimento apontando para produção.** O `vite.config.ts` usa por padrão o backend do Render, então quem roda `npm run dev` grava no banco de produção. O padrão deveria ser `http://localhost:3333`, com `BACKEND_URL=https://typecord-h907.onrender.com` só quando alguém quiser de propósito.
5. **`DB_CA_CERT` obrigatório quando `DB_SSL=true`**, para validar o certificado do banco.
6. **Monitor externo de uptime + alertas** (seção 7).
7. **Redis Adapter do Socket.IO** quando for preciso escalar horizontalmente (depende do item 1).
8. **Build do Cloudflare falhando nos PRs** (seção 5). Ver o log no painel e corrigir, para o check ficar verde e servir de preview.

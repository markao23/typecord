# syntax=docker/dockerfile:1

# Imagem de produção do backend (Fastify + Socket.IO).
#   docker build -t typecord-backend .
#   docker run --env-file .env -p 3333:3333 typecord-backend

# ---- build: compila o TypeScript e separa as dependências de produção ----
FROM node:26-alpine AS build
WORKDIR /app

COPY package*.json ./
# Com package-lock.json, instalação exata (npm ci); sem ele, npm install.
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; \
    else npm install --no-audit --no-fund; fi

COPY tsconfig*.json ./
COPY src ./src
RUN npm run build \
 && npm prune --omit=dev \
 && npm cache clean --force

# ---- runtime: só o JavaScript compilado e as dependências de produção ----
FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist

# Nunca roda como root.
USER node
EXPOSE 3333

# 503 quando o MySQL não responde: o container fica "unhealthy".
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-3333}/api/health" || exit 1

# `node` direto (e não `npm start`) para o SIGTERM do deploy chegar no processo
# e o graceful shutdown do server.ts rodar.
CMD ["node", "dist/server.js"]

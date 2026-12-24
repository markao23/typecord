# syntax=docker/dockerfile:1

# Imagem do site (build estático do Vite servido pelo nginx).
#   docker build --build-arg VITE_API_URL=https://api.exemplo.com -t typecord-frontend .
#   docker run -p 8080:8080 typecord-frontend
# Sem VITE_API_URL, o site chama /api e /socket.io no próprio domínio.

# ---- build ----
FROM node:24-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; \
    else npm install --no-audit --no-fund; fi

COPY . .
# Variáveis VITE_* entram no JavaScript na hora do build, não na execução.
ARG VITE_API_URL=""
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# ---- runtime: nginx sem root, na porta 8080 ----
FROM nginxinc/nginx-unprivileged:1.29-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

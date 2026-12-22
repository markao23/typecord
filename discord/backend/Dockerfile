FROM node:20-alpine

WORKDIR /app

# Copia apenas os arquivos de dependência primeiro (aproveita o cache do Docker)
COPY package*.json ./
RUN npm ci

# Copia o restante do código
COPY . .

# Se o seu projeto for TypeScript e tiver script de build, descomente a linha abaixo:
# RUN npm run build

EXPOSE 3333

# Em produção (Render), use "npm start". Para dev local, o compose sobrescreve se precisar.
CMD ["npm", "start"]
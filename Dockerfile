# Multi-stage Docker build for ClimaFlow (Express + Vite + Gemini API)
FROM node:22-slim AS builder
WORKDIR /app

COPY package.json ./
RUN npm install --include=dev

COPY . .
RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json ./
RUN npm install --omit=dev

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./server.js

EXPOSE 3000
CMD ["node", "server.js"]

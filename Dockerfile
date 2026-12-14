# syntax=docker/dockerfile:1

# Build the Vite client
FROM node:20-alpine AS client-build
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Install production-only server dependencies
FROM node:20-alpine AS server-deps
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev

# Production runtime: Express serves API + built client
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -S app && adduser -S app -G app

COPY --from=server-deps /app/server/node_modules ./server/node_modules
COPY server/package*.json ./server/
COPY server/server.js ./server/
COPY server/src ./server/src
COPY --from=client-build /app/client/dist ./client/dist

# Uploaded files are stored in Cloudflare R2 (no local uploads volume needed).

USER app
WORKDIR /app/server
EXPOSE 5000

CMD ["node", "server.js"]

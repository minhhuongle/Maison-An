FROM node:22-bookworm-slim AS tooling
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
COPY client/package.json client/package.json
COPY server/package.json server/package.json
RUN npm ci --no-fund
COPY client/ client/
COPY server/ server/
RUN npm run prisma:generate && npm run build

FROM tooling AS runtime-dependencies
RUN npm prune --omit=dev --ignore-scripts

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production LUXORA_SERVE_FRONTEND=1
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o node -g node /var/lib/luxora
COPY --from=runtime-dependencies /app/node_modules ./node_modules
COPY --from=tooling /app/server/dist ./server/dist
COPY --from=tooling /app/client/dist ./client/dist
USER node
EXPOSE 3001
CMD ["node", "server/dist/index.js"]

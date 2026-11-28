# ---- Stage 1: build the React frontend ----
FROM node:20-bookworm AS web
WORKDIR /build
COPY web/package.json web/package-lock.json ./web/
RUN cd web && (npm ci --no-audit --no-fund || npm install --no-audit --no-fund)
# The frontend imports shared NLU + speech modules from server/
COPY server ./server
COPY web ./web
RUN cd web && npm run build

# ---- Stage 2: server production dependencies (native build tools available here) ----
FROM node:20-bookworm AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

# ---- Stage 3: runtime ----
FROM node:20-bookworm-slim
ENV NODE_ENV=production \
    PORT=3000 \
    DB_PATH=/app/data/bolhisaab.db
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY server ./server
COPY tests ./tests
COPY --from=web /build/server/public ./server/public
RUN mkdir -p /app/data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]

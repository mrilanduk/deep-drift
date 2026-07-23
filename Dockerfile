# Deep Drift — Express serves the game + a SQLite-backed leaderboard on port 3000.
# Coolify build pack: "Dockerfile". Persist /data with a volume or scores reset on redeploy.
FROM node:20-bookworm-slim

WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/data/deepdrift.db

# Install deps first for better layer caching. better-sqlite3 uses prebuilt
# binaries on node20/glibc, so no compiler toolchain is needed here.
COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY server.js ./
COPY public/ ./public/

# Volume mount point for the SQLite file (Coolify: add persistent storage -> /data).
RUN mkdir -p /data
VOLUME ["/data"]

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD node -e "require('http').get('http://127.0.0.1:3000/healthz',r=>process.exit(r.statusCode===200?0:1)).on('error',()=>process.exit(1))"

CMD ["node", "server.js"]

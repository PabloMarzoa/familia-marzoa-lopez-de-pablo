# Stage 1: Build the React + Vite frontend
FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Production Runtime
FROM node:22-alpine AS runner

LABEL org.opencontainers.image.title="marzoa-lopez-de-pablo" \
      org.opencontainers.image.description="Árbol genealógico interactivo · Familia Marzoa López de Pablo" \
      org.opencontainers.image.source="https://github.com/PabloMarzoa/familia-marzoa-lopez-de-pablo"

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=9100
ENV HOST=0.0.0.0
ENV DATA_DIR=/app/data

# Install production server dependencies only
COPY package*.json ./
RUN npm ci --omit=dev

# Copy backend server and compiled frontend
COPY --from=builder /app/server.js ./server.js
COPY --from=builder /app/server ./server
COPY --from=builder /app/dist ./dist

# Create persistent data directory (mounted as PV)
RUN mkdir -p /app/data/uploads && chown -R node:node /app/data

VOLUME ["/app/data"]

EXPOSE 9100

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:9100/api/health || exit 1

USER node

CMD ["node", "server.js"]

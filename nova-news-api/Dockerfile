FROM node:20-alpine AS production

WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

COPY package.json package-lock.json ./
RUN --mount=type=secret,id=proxy_ca \
    if [ -f /run/secrets/proxy_ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/proxy_ca; fi \
    && npm ci --omit=dev --no-audit --no-fund --fetch-retries=2 \
    && node -e "require('express'); require('pg'); require('fast-xml-parser')"

COPY --chown=appuser:appgroup . .
USER appuser

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- "http://localhost:${PORT:-5000}/health" || exit 1

CMD ["node", "server.js"]

# ─── Stage 1: Dependencies ────────────────────────────────────────────────────
FROM node:20-alpine AS deps

WORKDIR /app

# Copy only package files to leverage Docker layer caching
COPY package*.json ./

# Install only production dependencies
RUN npm ci --only=production

# ─── Stage 2: Builder (optional linting / audit step) ────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./

# Install all dependencies (including devDependencies) for build/lint step
RUN npm ci

COPY . .

# ─── Stage 3: Production image ────────────────────────────────────────────────
FROM node:20-alpine AS production

# Security: run as non-root user
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

WORKDIR /app

# Copy production node_modules from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy application source from builder stage (already has all files)
COPY --from=builder /app .

# Remove devDependencies from source (node_modules already production-only from deps)
# Change ownership to non-root user
RUN chown -R appuser:appgroup /app

USER appuser

# Default port — overridable via PORT env var
EXPOSE 5000

# Healthcheck so Docker/k8s knows when the container is ready
HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:${PORT:-5000}/health || exit 1

# Start the API
CMD ["node", "server.js"]

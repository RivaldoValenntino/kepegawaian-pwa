# syntax=docker/dockerfile:1

# ---- Build stage: compile the production bundle ----
FROM node:20 AS build
WORKDIR /app

# Install deps (uses package-lock if present; falls back to install)
COPY package*.json ./
RUN npm install

# Build the app -> /app/dist (bundled, hashed assets + workbox service worker)
COPY . .
RUN npm run build

# ---- Runtime stage: serve the static build ----
FROM node:20-alpine AS runtime
WORKDIR /app

# `serve` is a tiny static file server; `-s` enables SPA history fallback
RUN npm install -g serve

# Only the built output ships in the runtime image (no source, no dev server)
COPY --from=build /app/dist ./dist

EXPOSE 3001

# Production: serve the built SPA. No Vite dev server, no HMR, no dev SW.
CMD ["serve", "-s", "dist", "-l", "3001"]

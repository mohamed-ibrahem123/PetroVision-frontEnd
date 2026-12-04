# syntax=docker/dockerfile:1

# ---- build: compile the React app to static files ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---- runtime: nginx serves the files and proxies /api and /hubs to the API ----
FROM nginx:1.29-alpine AS runtime

# Where nginx forwards /api and /hubs. In docker compose the API service is called "api".
ENV API_UPSTREAM=http://api:8080

COPY docker/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1

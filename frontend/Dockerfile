# ==============================================================================
# Multi-stage Production Dockerfile for EduFlow React 18 + Vite Frontend (Nginx)
# Build context: repository root (.) so infra/docker/nginx.conf is shared
# ==============================================================================
FROM node:22-alpine AS build
WORKDIR /workspace

ARG VITE_API_BASE_URL=/api/v1
ARG VITE_WS_URL=/ws
ARG VITE_JITSI_DOMAIN=meet.jit.si
ARG VITE_APP_NAME=EduFlow

ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_WS_URL=${VITE_WS_URL}
ENV VITE_JITSI_DOMAIN=${VITE_JITSI_DOMAIN}
ENV VITE_APP_NAME=${VITE_APP_NAME}

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY infra/docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1

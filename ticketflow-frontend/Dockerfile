# Stage 1: Build production Angular bundle
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build -- --configuration=production

# Stage 2: Serve static bundle & reverse-proxy /api to Gateway via Nginx
FROM nginx:1.27-alpine AS runtime
RUN rm -f /etc/nginx/conf.d/default.conf

COPY nginx.conf /etc/nginx/conf.d/ticketflow.conf
COPY --from=build /app/dist/ticketflow-frontend/browser /usr/share/nginx/html

EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --retries=6 --start-period=5s \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1

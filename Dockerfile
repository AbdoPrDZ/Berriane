# The finished page of Berriane in a small web server. See "Run it with Docker" in README.md.

FROM node:26.13.0-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
# Stops when a file is published that may not be.
RUN npm run build

FROM nginx:1.30.9-alpine-slim
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist /srv/berriane
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]

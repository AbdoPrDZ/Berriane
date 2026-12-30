# Two images: "web" holds the finished pages in a small web server, "server" the program for accounts.
# docker-compose.yml puts them together. See "Run it with Docker" in README.md.

FROM node:26.13.0-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund
COPY . .
# Stops when a file is published that may not be.
RUN npm run build

FROM node:26.13.0-slim AS server
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8787 FILES=/files
# What only the pages need is in devDependencies: it is part of the finished files.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund
COPY server server
# What pages and server share.
COPY ui/src/data/account.ts ui/src/data/contribution.ts ui/src/data/glb.ts ui/src/data/position.ts ui/src/data/public.ts \
  ui/src/data/published.ts ui/src/data/shape.ts ui/src/data/simpler.ts ui/src/data/
COPY ui/src/core/given.ts ui/src/core/pack.ts ui/src/core/
# The volume for what people send takes its owner from here.
RUN mkdir /files && chown node:node /files
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD ["node", "-e", "fetch('http://127.0.0.1:8787/api/health').then((a) => process.exit(a.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "server/main.ts"]

# The last one is what `docker build .` makes.
FROM nginx:1.30.9-alpine-slim AS web
COPY docker/nginx.conf /etc/nginx/nginx.conf
COPY --from=build /app/dist /srv/berriane
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]

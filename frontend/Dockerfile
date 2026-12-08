# Web image: built frontend served by Caddy. The Caddyfile (domain, proxy, password) lives on the server.
FROM node:24-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM caddy:2
COPY --from=build /src/dist /srv

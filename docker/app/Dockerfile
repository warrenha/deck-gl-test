FROM node:26-alpine AS build

WORKDIR /workspace

RUN npm install --global pnpm@10.31.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY ais-encounter-tool/package.json ais-encounter-tool/package.json
COPY ais-websocket-db-tool/package.json ais-websocket-db-tool/package.json
COPY deck-gl-api/package.json deck-gl-api/package.json
COPY deck-gl-app/package.json deck-gl-app/package.json

RUN pnpm install --frozen-lockfile --filter deck-gl-app...

COPY deck-gl-app deck-gl-app

RUN pnpm --filter deck-gl-app build

FROM nginx:1.29-alpine AS runtime

COPY docker/app/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /workspace/deck-gl-app/dist /usr/share/nginx/html

EXPOSE 80

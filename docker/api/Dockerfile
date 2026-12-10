FROM node:26-alpine AS build

WORKDIR /workspace

RUN npm install --global pnpm@10.31.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY ais-encounter-tool/package.json ais-encounter-tool/package.json
COPY ais-websocket-db-tool/package.json ais-websocket-db-tool/package.json
COPY deck-gl-api/package.json deck-gl-api/package.json
COPY deck-gl-app/package.json deck-gl-app/package.json

RUN pnpm install --frozen-lockfile --filter deck-gl-api...

COPY deck-gl-api deck-gl-api

RUN pnpm --filter deck-gl-api build

FROM node:26-alpine AS runtime

ENV NODE_ENV=production
ENV PORT=3001

WORKDIR /workspace/deck-gl-api

COPY --from=build /workspace/node_modules /workspace/node_modules
COPY --from=build /workspace/deck-gl-api/node_modules ./node_modules
COPY --from=build /workspace/deck-gl-api/package.json ./package.json
COPY --from=build /workspace/deck-gl-api/dist ./dist

USER node

EXPOSE 3001

CMD ["node", "dist/index.js"]

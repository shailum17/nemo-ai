FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json tsconfig.base.json ./
COPY apps/server/package.json apps/server/
COPY apps/mobile/package.json apps/mobile/
COPY packages/shared/package.json packages/shared/
RUN npm ci --include-workspace-root --workspace @nemo/server --workspace @nemo/shared --no-audit --no-fund
COPY packages/shared/src packages/shared/src
COPY apps/server/tsconfig.json apps/server/
COPY apps/server/src apps/server/src
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY apps/server/package.json apps/server/
COPY apps/mobile/package.json apps/mobile/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev --workspace @nemo/server --workspace @nemo/shared --no-audit --no-fund && mkdir -p /data && chown node:node /data
COPY --from=build /app/apps/server/dist apps/server/dist
ENV HOST=0.0.0.0 PORT=8080 DB_PATH=/data/nemo.sqlite NODE_ENV=production
USER node
EXPOSE 8080
CMD ["node", "apps/server/dist/apps/server/src/index.js"]

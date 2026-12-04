FROM node:24-bookworm-slim AS build
WORKDIR /workspace
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"
COPY packages/api/package.json ./packages/api/
COPY packages/web/package.json ./packages/web/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm --filter @iskra/api... install --frozen-lockfile
COPY packages/api ./packages/api
COPY packages/shared ./packages/shared
RUN pnpm --filter @iskra/api... build
RUN pnpm --filter @iskra/api deploy --legacy --prod /opt/api

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /opt/api/ ./
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]

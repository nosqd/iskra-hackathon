FROM node:24-bookworm-slim AS build
WORKDIR /workspace
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
RUN npm install --global "$(node -p 'require("./package.json").packageManager')"
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/shared/package.json ./packages/shared/
RUN pnpm --filter @project/api... install --frozen-lockfile
COPY apps/api ./apps/api
COPY packages/shared ./packages/shared
RUN pnpm --filter @project/api... build
RUN pnpm --filter @project/api deploy --legacy --prod /opt/api

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /opt/api/ ./
USER node
EXPOSE 3000
CMD ["node", "dist/index.js"]

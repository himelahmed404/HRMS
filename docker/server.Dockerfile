# syntax=docker/dockerfile:1

FROM node:22-bookworm-slim AS build
WORKDIR /app

COPY HRMS-Server/package.json ./
RUN npm install --include=dev

COPY HRMS-Server/tsconfig.json ./tsconfig.json
COPY HRMS-Server/src ./src
COPY HRMS-Server/scripts/validate-env.mjs ./scripts/validate-env.mjs
RUN --mount=type=secret,id=project_env,target=/run/secrets/project_env \
    HRMS_ENV_FILE=/run/secrets/project_env npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PORT=5000
WORKDIR /app

COPY HRMS-Server/package.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY --from=build --chown=node:node /app/dist ./dist

USER node
EXPOSE 5000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=10 \
  CMD node -e "fetch('http://127.0.0.1:' + process.env.PORT + '/api/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]

# The calendar server and the built web page in one image. No stage installs a compiler:
# better-sqlite3 ships ready-made binaries for Linux x64 and ARM 64-bit. Both installs skip
# install scripts, because npm would otherwise compile better-sqlite3 from source.

# Builds all three workspaces.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --ignore-scripts
COPY tsconfig.base.json ./
COPY shared shared
COPY server server
COPY web web
RUN npm run build

# Installs only what the server needs to run. The web page's packages are already in its build.
FROM node:24-bookworm-slim AS runtime-deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY shared/package.json shared/
COPY server/package.json server/
COPY web/package.json web/
RUN npm ci --ignore-scripts --omit=dev --workspace=@calendar/shared --workspace=@calendar/server

FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    PORT=3000 \
    WEB_DIR=/app/web/dist \
    DATABASE_FILE=/app/data/calendar.db
WORKDIR /app
COPY --from=runtime-deps /app ./
COPY --from=build /app/shared/dist shared/dist
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/web/dist web/dist
RUN mkdir data && chown node:node data
USER node
EXPOSE 3000
CMD ["node", "server/dist/index.js"]

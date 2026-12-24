# Build context: repository root.
#   docker build -f backend/services/auth-service/Dockerfile -t fitzen/auth-service .
# The same image runs the API (default) and the BullMQ worker (`node dist/worker.js`).

FROM node:24-bookworm-slim AS build
WORKDIR /repo
COPY packages/contracts/package.json packages/contracts/package-lock.json packages/contracts/
RUN npm ci --prefix packages/contracts --omit=dev
COPY backend/package.json backend/package-lock.json backend/
COPY backend/shared/package.json backend/shared/
COPY backend/gateway/package.json backend/gateway/
COPY backend/services/auth-service/package.json backend/services/auth-service/
COPY backend/services/profile-service/package.json backend/services/profile-service/
COPY backend/services/ai-orchestrator/package.json backend/services/ai-orchestrator/
COPY backend/services/social-service/package.json backend/services/social-service/
COPY backend/services/nutrition-service/package.json backend/services/nutrition-service/
COPY backend/services/media-service/package.json backend/services/media-service/
RUN npm ci --prefix backend --ignore-scripts
COPY packages/contracts/src packages/contracts/src
COPY backend/scripts backend/scripts
COPY backend/shared/src backend/shared/src
COPY backend/services/auth-service/src backend/services/auth-service/src
RUN cd backend/services/auth-service && npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /repo/backend/services/auth-service/dist/package.json ./package.json
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /repo/backend/services/auth-service/dist ./dist
USER node
EXPOSE 4001
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.AUTH_PORT||4001)+'/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--enable-source-maps", "dist/main.js"]

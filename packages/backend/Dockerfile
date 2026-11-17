FROM node:22-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/backend/package*.json ./packages/backend/

# Install dependencies
RUN npm ci --workspace=@tk/shared --workspace=@tk/backend

# Copy source
COPY packages/shared ./packages/shared
COPY packages/backend ./packages/backend
COPY tsconfig.json ./

# Build (shared types first, then typecheck + bundle backend; @tk/shared is inlined)
RUN npm run build --workspace=@tk/shared
RUN npm run build --workspace=@tk/backend

# Production dependencies only (no devDependencies)
FROM node:22-alpine AS deps

WORKDIR /app

COPY package*.json ./
COPY packages/shared/package*.json ./packages/shared/
COPY packages/backend/package*.json ./packages/backend/

RUN npm ci --omit=dev --workspace=@tk/backend

# Production image
FROM node:22-alpine

WORKDIR /app

# npm workspaces may nest some deps under packages/backend/node_modules,
# so keep the same layout as the install stage.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/backend/node_modules ./packages/backend/node_modules
COPY --from=builder /app/packages/backend/dist ./packages/backend/dist
COPY packages/backend/package.json ./packages/backend/

WORKDIR /app/packages/backend

ENV NODE_ENV=production

USER node

EXPOSE 3000

CMD ["node", "dist/index.js"]

# syntax=docker/dockerfile:1
# Build stage
FROM node:20-alpine AS builder

# Check https://github.com/nodejs/docker-node/tree/b4117f9333da4138b03a546ec926ef50a31506c3#nodealpine to understand why libc6-compat might be needed.
RUN apk add --no-cache libc6-compat python3 make g++

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Install only production dependencies
COPY package*.json ./
RUN apk add --no-cache libc6-compat \
    && npm ci --omit=dev \
    && npm cache clean --force

COPY --from=builder /app/dist ./dist

# Create cache directory
ENV OPENDART_CACHE_DIR=/app/data
RUN mkdir -p /app/data

# 기업코드 DB를 이미지에 미리 만든다 (런타임 메모리 부족·콜드스타트 지연 방지).
# API 키는 BuildKit secret으로만 들어와 이미지 레이어에 남지 않는다.
#   docker build --secret id=opendart_api_key,env=OPENDART_API_KEY .
# secret 없이 빌드하면 이 단계는 건너뛰고, 서버 시작 시 내려받는다.
# CORPCODE_BUILD_ID가 바뀌면 빌드 캐시를 쓰지 않고 새로 내려받는다.
ARG CORPCODE_BUILD_ID=manual
RUN --mount=type=secret,id=opendart_api_key \
    echo "corpcode build ${CORPCODE_BUILD_ID}" \
    && node dist/scripts/build-corpcode-db.js

EXPOSE 3000

# Set transport to SSE by default for Docker
ENV MCP_TRANSPORT=sse

CMD ["node", "dist/index.js"]

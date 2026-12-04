# Local dev only: Expo web dev server. Source is copied in at build time and kept in
# sync by `docker compose watch` (see docs/deploy.md); node_modules is installed in the image.
FROM node:22.14.0-alpine3.21

ENV EXPO_NO_TELEMETRY=1

WORKDIR /app/mobile

RUN apk add --no-cache git

COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY mobile/ ./

EXPOSE 8081
CMD ["npx", "expo", "start", "--web", "--host", "lan", "--port", "8081"]

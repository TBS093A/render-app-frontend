# Build stage: Gatsby static site
FROM node:20-bookworm-slim AS build

WORKDIR /app

ENV GATSBY_TELEMETRY_DISABLED=1

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

RUN npm run build

# Runtime stage: unprivileged nginx (uid 101) serving the static files on 8080
FROM nginxinc/nginx-unprivileged:1.29-alpine

# Pick up Alpine security fixes newer than the base image (Trivy image gate)
USER root
RUN apk upgrade --no-cache

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/public /usr/share/nginx/html

USER nginx

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]

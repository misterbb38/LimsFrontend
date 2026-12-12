# Image de production du frontend Bioram : build Vite puis service par nginx.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# Adresse publique de l'API, fixee au moment du build.
ARG VITE_APP_API_BASE_URL
ENV VITE_APP_API_BASE_URL=$VITE_APP_API_BASE_URL
RUN test -n "$VITE_APP_API_BASE_URL" || (echo "VITE_APP_API_BASE_URL manquant" && exit 1)
RUN npx vite build --outDir /out --emptyOutDir

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /out /usr/share/nginx/html
EXPOSE 80

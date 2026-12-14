# Compila la SPA (multistage) y deja el resultado en un volumen que sirve Nginx (sección 12.3).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Vacía: Nginx sirve la SPA y la API en el mismo origen (/api/v1).
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM alpine:3.20
COPY --from=build /app/dist /build
# Copia la SPA compilada al volumen compartido con Nginx y termina.
CMD ["sh", "-c", "rm -rf /spa/* && cp -r /build/. /spa/ && echo 'SPA copiada al volumen'"]

# --- Étape de Build ---
FROM node:22-alpine AS build
WORKDIR /app

# Définition des variables d'environnement de build (Vite)
ARG VITE_GEMINI_API_KEY
ARG VITE_GATEWAY_URL
ARG VITE_WEBSOCKET_URL

ENV VITE_GEMINI_API_KEY=$VITE_GEMINI_API_KEY
ENV VITE_GATEWAY_URL=$VITE_GATEWAY_URL
ENV VITE_WEBSOCKET_URL=$VITE_WEBSOCKET_URL

# Installation des dépendances
COPY package.json package-lock.json ./
RUN npm install

# Build du projet
COPY . .
RUN npm run build

# --- Étape de Production ---
FROM nginx:alpine

# Copie des fichiers buildés depuis l'étape de build
COPY --from=build /app/dist /usr/share/nginx/html

# Configuration Nginx personnalisée
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080

CMD ["nginx", "-g", "daemon off;"]

#!/bin/bash
# Script de déploiement automatique sur Google Cloud Run
# Noms des services demandés par l'utilisateur
PROJECT_ID=$(gcloud config get-value project)
REGION="us-central1"

FRONT_SERVICE="frontdataverse"
BACK_SERVICE="backenddataverse"

echo "🚀 Déploiement de DataVerse sur GCP..."
echo "Projet: $PROJECT_ID | Région: $REGION"

# 1. Déploiement du Backend (pour obtenir son URL)
echo "📦 Build et Push du Backend..."
# Remplacez VOS_CLES_ICI par vos véritables clés API ou utilisez Secret Manager
gcloud run deploy $BACK_SERVICE \
  --source ./adk_service \
  --region $REGION \
  --allow-unauthenticated \
  --set-env-vars "GOOGLE_API_KEY=${GOOGLE_API_KEY},SHAPE3D_API_KEY=${SHAPE3D_API_KEY},SHAPE3D_API_URL=${SHAPE3D_API_URL:-https://shape3d.opendatahive.com}"

# Récupération de l'URL du backend pour le frontend
BACKEND_URL=$(gcloud run services describe $BACK_SERVICE --region $REGION --format='value(status.url)')
echo "✅ Backend déployé à : $BACKEND_URL"

# Déduction de l'URL WebSocket du backend (https -> wss)
WS_URL=$(echo $BACKEND_URL | sed 's/https/wss/')/ws
echo "🔗 WebSocket URL: $WS_URL"

# 2. Déploiement du Frontend via Cloud Build
echo "📦 🛠 Construction de l'image Frontend via Cloud Build..."
IMAGE_URL="gcr.io/$PROJECT_ID/$FRONT_SERVICE"

# Utilisation des substitutions déclarées dans le YAML
gcloud builds submit --config cloudbuild_front.yaml \
  --substitutions="_VITE_GEMINI_API_KEY=${GOOGLE_API_KEY},_VITE_GATEWAY_URL=$BACKEND_URL,_VITE_WEBSOCKET_URL=$WS_URL"

echo "🚀 Déploiement du Frontend sur Cloud Run..."
gcloud run deploy $FRONT_SERVICE \
  --image $IMAGE_URL \
  --region $REGION \
  --allow-unauthenticated

echo "🎉 Déploiement terminé !"
echo "Frontend: $(gcloud run services describe $FRONT_SERVICE --region $REGION --format='value(status.url)')"

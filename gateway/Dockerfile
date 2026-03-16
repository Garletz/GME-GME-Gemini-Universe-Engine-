FROM node:22-alpine

WORKDIR /app

# Copy package files and install production dependencies
COPY package.json ./
RUN npm install --omit=dev

# Copy source
COPY index.js ./

# Cloud Run defaults to 8080
EXPOSE 8080

CMD ["node", "index.js"]

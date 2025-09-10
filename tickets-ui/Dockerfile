# Solution d'urgence - CSS forcé inline
FROM node:18-alpine AS build

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm ci && npm cache clean --force

# Copy all source files
COPY . .

# Build simple sans arguments problématiques
RUN npm run build -- --configuration=production

# Production stage avec configuration nginx simplifiée
FROM nginx:alpine

# Install debugging tools
RUN apk add --no-cache wget curl

# Copy built files
COPY --from=build /app/dist/sakai-ng /usr/share/nginx/html

# Create a minimal nginx config
RUN echo 'server { \
    listen 80; \
    root /usr/share/nginx/html; \
    index index.html; \
    \
    location / { \
        try_files $uri $uri/ /index.html; \
    } \
    \
    location /api/ { \
        proxy_pass http://hps-backend:8000; \
        proxy_set_header Host $host; \
        proxy_set_header X-Real-IP $remote_addr; \
    } \
}' > /etc/nginx/conf.d/default.conf

# Debug information
RUN echo "=== BUILD DEBUG INFO ===" && \
    ls -la /usr/share/nginx/html && \
    echo "=== CSS FILES ===" && \
    find /usr/share/nginx/html -name "*.css" && \
    echo "=== INDEX.HTML SIZE ===" && \
    wc -c /usr/share/nginx/html/index.html && \
    echo "=== FIRST 500 CHARS OF INDEX.HTML ===" && \
    head -c 500 /usr/share/nginx/html/index.html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
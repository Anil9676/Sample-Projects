FROM node:20-alpine
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev

COPY tsconfig.json ./
COPY src ./src
RUN npm install -D typescript @types/node @types/express @types/cors @types/cookie-parser @types/bcryptjs @types/jsonwebtoken \
  && npm run build \
  && npm prune --omit=dev

RUN mkdir -p /app/data
ENV NODE_ENV=production
ENV PORT=4000
ENV DB_PATH=/app/data/quickcart.sqlite

EXPOSE 4000
CMD ["node", "dist/server.js"]

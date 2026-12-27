FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production

# install production dependencies first so Docker can cache this layer
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .
EXPOSE 5000
USER node
CMD ["node", "server.js"]

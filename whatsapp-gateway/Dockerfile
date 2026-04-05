FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY . .
RUN mkdir -p sessions
EXPOSE 3002
CMD ["node", "src/index.js"]

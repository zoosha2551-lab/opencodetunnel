FROM node:22-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
ENV NODE_ENV=production PORT=4096 HOST=0.0.0.0 DATA_DIR=/data
VOLUME ["/data"]
EXPOSE 4096
CMD ["node", "src/server.js"]

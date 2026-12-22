FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm install --omit=dev
COPY --chown=node:node src ./src
COPY --chown=node:node mcp-server ./mcp-server
USER node
EXPOSE 3000
CMD ["npm","start"]

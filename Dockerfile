FROM node:22-bookworm-slim
WORKDIR /app
COPY --chown=node:node . .
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production PORT=3000 CLUB_DB=/data/events.sqlite
EXPOSE 3000
VOLUME ["/data"]
CMD ["node", "src/server.cjs"]

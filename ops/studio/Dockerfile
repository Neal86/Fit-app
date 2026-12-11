FROM node:22-alpine
WORKDIR /app
COPY ops/studio/ .
RUN mkdir -p /data && chown node:node /data
USER node
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
EXPOSE 3000
CMD ["node","--max-old-space-size=192","server.mjs"]

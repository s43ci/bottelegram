FROM node:22-alpine
WORKDIR /app
COPY package.json server.mjs push.mjs secure.mjs web.mjs mail.mjs ./
COPY public ./public
ENV PORT=3000 DB_FILE=/data/platform.db
VOLUME /data
EXPOSE 3000
CMD ["node", "server.mjs"]

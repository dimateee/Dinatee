FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg python3-venv ca-certificates tini && rm -rf /var/lib/apt/lists/* \
 && python3 -m venv /opt/ytdlp && /opt/ytdlp/bin/pip install --no-cache-dir "yt-dlp[default,curl-cffi]" && ln -s /opt/ytdlp/bin/yt-dlp /usr/local/bin/yt-dlp
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY server server
COPY shared shared
COPY assets assets
COPY --from=web /app/dist dist
ENV NODE_ENV=production DATA_DIR=/data
VOLUME /data
EXPOSE 8080
ENTRYPOINT ["tini", "--"]
CMD ["node", "--no-warnings", "server/index.js"]

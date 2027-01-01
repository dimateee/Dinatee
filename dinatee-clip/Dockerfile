FROM node:22-bookworm-slim AS web
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ffmpeg python3-venv ca-certificates tini && rm -rf /var/lib/apt/lists/*
# Слух и поиск вебки
COPY server/requirements.txt /tmp/requirements.txt
RUN python3 -m venv /opt/py && /opt/py/bin/pip install --no-cache-dir -r /tmp/requirements.txt
# Загрузчик видео отдельно: его обновляют чаще всего
ARG YTDLP_DATE=
RUN python3 -m venv /opt/ytdlp && /opt/ytdlp/bin/pip install --no-cache-dir -U "yt-dlp[default,curl-cffi]" && ln -s /opt/ytdlp/bin/yt-dlp /usr/local/bin/yt-dlp
COPY --from=web /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=web /app/node_modules node_modules
COPY --from=web /app/dist dist
COPY package.json ./
COPY server server
COPY shared shared
COPY assets assets
ENV NODE_ENV=production DATA_DIR=/data
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD ["node", "-e", "fetch('http://127.0.0.1:8080/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
ENTRYPOINT ["tini", "--"]
CMD ["node", "--no-warnings", "server/index.js"]

FROM node:22-alpine
# pdftotext — чтобы искать по тексту PDF, загруженных в методичку
RUN apk add --no-cache poppler-utils
WORKDIR /app
COPY . .
ENV PORT=3000 DATA_DIR=/data
VOLUME /data
EXPOSE 3000
CMD ["node", "server.js"]

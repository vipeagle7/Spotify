FROM oven/bun:1
RUN apt-get update && apt-get install -y --no-install-recommends python3 ca-certificates curl && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp && chmod +x /usr/local/bin/yt-dlp && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ENV YTM_BASE=https://music.youtube.com YT_DLP_PATH=/usr/local/bin/yt-dlp
EXPOSE 2010
CMD ["bun","index.ts"]

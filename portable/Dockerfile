FROM node:22-bookworm-slim
WORKDIR /app
RUN apt-get update && apt-get install -y python3 python3-venv && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
RUN npm ci
COPY . .
RUN python3 -m venv .venv && .venv/bin/pip install -r portable/requirements.txt && node portable/build.mjs
ENV HOST=0.0.0.0 PORT=8787 DATA_DIR=/data
EXPOSE 8787
CMD ["node","--experimental-sqlite","portable/server.mjs"]

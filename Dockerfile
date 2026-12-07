FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN node backend/export-seed.mjs && VITE_SCRN_API=1 npm run build

FROM python:3.12-slim-bookworm
WORKDIR /app
COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY backend/requirements.txt .
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir -r requirements.txt
COPY --from=build /app/dist dist
COPY --from=build /app/backend backend
COPY src src
COPY package.json .
CMD ["uvicorn","backend.app:app","--host","0.0.0.0","--port","8000"]

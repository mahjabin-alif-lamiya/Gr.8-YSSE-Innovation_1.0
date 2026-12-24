# The whole product in one container: Next.js is public, the API only listens inside.
FROM node:24-slim AS web
WORKDIR /web
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN BUILD_STANDALONE=1 NEXT_TELEMETRY_DISABLED=1 npm run build

FROM python:3.14-slim
# LightGBM needs the OpenMP runtime
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/app app
COPY backend/models models
RUN python -m compileall -q app
COPY --from=web /usr/local/bin/node /usr/local/bin/node
COPY --from=web /web/.next/standalone web
COPY --from=web /web/.next/static web/.next/static
COPY --from=web /web/public web/public
COPY start.sh .
RUN useradd --system app && mkdir -p web/.next/cache && chown -R app web/.next/cache
USER app
ENV NODE_ENV=production OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PORT=3000
EXPOSE 3000
CMD ["bash", "start.sh"]

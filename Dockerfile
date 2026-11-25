# Imagen del frontend de Conecta Emprende (Angular 17 con SSR) para el servidor UEES (RF-27, T2.1).
#
#   docker build -t conecta-emprende-frontend --build-arg API_URL=https://conectaemprende.uees.edu.ec .
#   docker run -p 4000:4000 conecta-emprende-frontend
#
# API_URL es la URL publica del backend tal como la ve el navegador. Angular la incrusta en el
# bundle al compilar, por eso es un argumento de construccion y no una variable de ejecucion.

# --- Etapa 1: compilacion (Node 20, version soportada por Angular 17) ----------------------
FROM node:20.20.2-alpine AS build
WORKDIR /app

# Dependencias primero, para aprovechar la cache de Docker mientras package*.json no cambien
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .

ARG API_URL=http://localhost:8080
# Sustituye la URL del backend en src/environments/environment.ts solo dentro de la imagen
# (el archivo versionado no se modifica) y falla si el reemplazo no se aplico.
# --prerender=false: las paginas con datos (inicio, emprendimientos, blog...) se renderizan en
# cada peticion con datos vigentes. Prerenderizadas en el build quedarian congeladas, y la cache
# de transferencia HTTP de Angular le entregaria al navegador los datos de la fecha del build.
RUN case "$API_URL" in http://*|https://*) ;; *) echo "API_URL debe empezar con http:// o https://" >&2; exit 1 ;; esac \
 && API_URL="${API_URL%/}" \
 && sed -i -E "s#api_url: *'[^']*'#api_url: '${API_URL}'#" src/environments/environment.ts \
 && grep -q "api_url: '${API_URL}'" src/environments/environment.ts \
 && npx ng build --configuration production --prerender=false

# --- Etapa 2: ejecucion (servidor SSR de Angular sobre Express) ----------------------------
FROM node:22.23.5-alpine AS runtime
ENV NODE_ENV=production \
    PORT=4000
WORKDIR /app

# El build de Angular 17 empaqueta Express y @angular/ssr dentro de dist/: no hace falta node_modules
COPY --from=build --chown=node:node /app/dist/conecta-emprende ./dist/conecta-emprende
# Precarga opcional para el entorno local: solo actua si se activa con NODE_OPTIONS y las
# variables SSR_API_URL / SSR_API_PUBLIC_URL (ver docker/ssr-api-interna.mjs y compose.yaml raiz)
COPY --chown=node:node docker/ssr-api-interna.mjs ./docker/ssr-api-interna.mjs

USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||4000)+'/').then(r=>process.exit(r.status<500?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/conecta-emprende/server/server.mjs"]

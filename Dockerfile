# Builds from a clean clone: needs neither mise nor anything built before (ADR-0004).
# The major versions of Node and Java are the same as in mise.toml.

FROM node:26-slim AS frontend
WORKDIR /app
COPY api/package.json api/package-lock.json api/
COPY frontend/package.json frontend/package-lock.json frontend/
RUN npm ci --prefix api --no-fund --no-audit && npm ci --prefix frontend --no-fund --no-audit
COPY api api
COPY frontend frontend
RUN npm run build --prefix api && npm run build --prefix frontend

FROM eclipse-temurin:25-jdk AS backend
WORKDIR /app
COPY backend backend
COPY --from=frontend /app/api/generated api/generated
COPY --from=frontend /app/frontend/dist frontend/dist
RUN --mount=type=cache,target=/root/.gradle cd backend && ./gradlew --no-daemon bootJar

FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=backend /app/backend/build/libs/calendar.jar .
USER nobody
EXPOSE 8080
CMD ["java", "-jar", "calendar.jar"]

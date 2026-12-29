FROM node:24-bookworm-slim AS web
WORKDIR /work/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm test && npm run build

FROM maven:3.9-eclipse-temurin-21 AS service
WORKDIR /work/backend
COPY backend/ ./
COPY --from=web /work/frontend/dist /work/frontend/dist
COPY --from=web /work/frontend/assets /work/frontend/assets
# The public Maven endpoint can throttle shared build runners.
RUN mvn -B -ntp -s docker-settings.xml package || mvn -B -ntp -U package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=service /work/backend/target/budgetbuddy-*.jar /app/budgetbuddy.jar
COPY --from=web /work/frontend/licenses /app/licenses
USER 10001:10001
ENV BIND_ADDRESS=0.0.0.0
EXPOSE 8080
ENTRYPOINT ["java","-XX:TieredStopAtLevel=1","-jar","/app/budgetbuddy.jar"]

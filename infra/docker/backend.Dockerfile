# ==============================================================================
# Multi-stage Production Dockerfile for EduFlow Spring Boot 4.2 (Java 21) Backend
# Build context: repository root (.) — aligned with backend/Dockerfile
# ==============================================================================
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace

COPY backend/pom.xml backend/mvnw ./
COPY backend/.mvn ./.mvn
RUN chmod +x ./mvnw && ./mvnw -B dependency:go-offline

COPY backend/src ./src
RUN ./mvnw -B -DskipTests package

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN addgroup -S eduflow && adduser -S eduflow -G eduflow
COPY --from=build --chown=eduflow:eduflow /workspace/target/eduflow-backend-*.jar /app/app.jar

USER eduflow
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -q -O - http://localhost:8080/actuator/health | grep -q '"status":"UP"' || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-XX:+UseZGC", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]

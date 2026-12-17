# ==============================================================================
# Multi-stage Dockerfile for EduFlow Spring Boot 4.2 (Java 21) Backend
# ==============================================================================
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /workspace

COPY backend/pom.xml backend/mvnw ./
COPY backend/.mvn ./.mvn
RUN chmod +x ./mvnw && ./mvnw dependency:go-offline -B

COPY backend/src ./src
RUN ./mvnw package -DskipTests -B

FROM eclipse-temurin:21-jre-alpine AS runtime
WORKDIR /app

RUN addgroup -S eduflow && adduser -S eduflow -G eduflow
COPY --from=build /workspace/target/eduflow-backend-*.jar app.jar

USER eduflow
EXPOSE 8080

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD wget -q -O - http://127.0.0.1:8080/actuator/health | grep -q '"status":"UP"' || exit 1

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-XX:+UseZGC", "-jar", "/app/app.jar"]

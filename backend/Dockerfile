# =============================================================================
# SMART COMPLAINT PLATFORM - BACKEND PRODUCTION DOCKERFILE
# Multi-stage build targeting Render deployment with Eclipse Temurin Java 21
# =============================================================================

# Stage 1: Build the Spring Boot application
FROM eclipse-temurin:21-jdk-jammy AS build
WORKDIR /app

# Copy Maven wrapper configuration and dependencies descriptor
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw dependency:go-offline -B || true

# Copy source code and package executable archive
COPY src/ src/
RUN ./mvnw clean package -DskipTests -B

# Stage 2: Minimal hardened runtime image
FROM eclipse-temurin:21-jre-jammy
WORKDIR /app

# Run as non-privileged service user
RUN groupadd -r spring && useradd -r -g spring spring
USER spring:spring

# Copy repackaged production artifact from build stage
COPY --from=build --chown=spring:spring /app/target/smart-complaint-backend-*.jar app.jar

# Dynamic port binding for Render ($PORT)
ENV SPRING_PROFILES_ACTIVE=prod \
    PORT=8081

EXPOSE 8081

ENTRYPOINT ["java", "-Djava.security.egd=file:/dev/./urandom", "-jar", "app.jar"]

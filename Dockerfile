# Backend image for Render (it has no built-in Java runtime)
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
COPY src/main src/main
RUN mvn -B -q package -Dmaven.test.skip=true

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/finance-platform-1.0.0.jar app.jar
# Sized for a 512 MB instance: the JVM also needs memory outside the heap
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=50 -XX:+UseSerialGC -Xss512k"
# Render says which port to use in PORT
CMD ["sh", "-c", "exec java -jar app.jar --server.port=${PORT:-8082}"]

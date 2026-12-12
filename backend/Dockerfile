FROM maven:3.10.2-eclipse-temurin-21-alpine AS build
WORKDIR /src
COPY pom.xml .
COPY src ./src
RUN mvn -B -Dmaven.test.skip=true package \
    && test -f target/pokedex-0.0.1-SNAPSHOT.jar

FROM eclipse-temurin:21.0.13.1_2-jre-alpine
RUN apk add --no-cache curl \
    && addgroup -S pokedex \
    && adduser -S -G pokedex -H -h /app pokedex
WORKDIR /app
COPY --from=build --chown=pokedex:pokedex /src/target/pokedex-0.0.1-SNAPSHOT.jar app.jar
USER pokedex
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]

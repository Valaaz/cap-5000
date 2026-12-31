# The Firestore emulator needs Java: it lives here rather than on the machine.
FROM eclipse-temurin:25-jre AS java
FROM node:24-bookworm-slim
COPY --from=java /opt/java/openjdk /opt/java
ENV PATH="/opt/java/bin:$PATH" FIREBASE_EMULATORS_PATH=/opt/emulators HOME=/tmp
RUN npm install -g firebase-tools@15 && firebase setup:emulators:firestore && chmod -R a+rX /opt/emulators

#!/bin/sh
# Runs the emulator tests inside Docker, with the project's own node_modules.
set -e
cd "$(dirname "$0")/.."
docker build -q -t cap5000-emulator -f rules/Dockerfile rules >/dev/null
docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp/home -v "$PWD":/app -w /app cap5000-emulator \
  firebase emulators:exec --only firestore,auth --project demo-cap5000 \
  "npx vitest run -c vitest.rules.config.ts"

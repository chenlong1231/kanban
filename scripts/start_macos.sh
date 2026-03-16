#!/usr/bin/env bash
set -euo pipefail

IMAGE_NAME="pm-mvp"
CONTAINER_NAME="pm-mvp"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed or not on PATH."
  exit 1
fi

if ! docker info >/dev/null 2>&1; then
  echo "Docker is installed but not accessible for this user."
  echo "Ensure Docker daemon is running and your user can access docker.sock."
  exit 1
fi

docker build -t "$IMAGE_NAME" .

docker rm -f "$CONTAINER_NAME" >/dev/null 2>&1 || true

docker run -d \
  --name "$CONTAINER_NAME" \
  -p 8000:8000 \
  --env-file .env \
  "$IMAGE_NAME"

echo "Container started: $CONTAINER_NAME"
echo "Open: http://127.0.0.1:8000"
echo "Health: http://127.0.0.1:8000/api/health"

#!/usr/bin/env bash
set -euo pipefail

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

docker rm -f "$CONTAINER_NAME"

echo "Container stopped and removed: $CONTAINER_NAME"

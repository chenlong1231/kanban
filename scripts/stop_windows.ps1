$ErrorActionPreference = "Stop"

$containerName = "pm-mvp"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
	Write-Error "Docker is not installed or not on PATH."
}

try {
	docker info | Out-Null
} catch {
	Write-Error "Docker is installed but not accessible for this user. Ensure Docker is running and permissions are configured."
}

docker rm -f $containerName

Write-Host "Container stopped and removed: $containerName"

$ErrorActionPreference = "Stop"

$imageName = "pm-mvp"
$containerName = "pm-mvp"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  Write-Error "Docker is not installed or not on PATH."
}

try {
  docker info | Out-Null
} catch {
  Write-Error "Docker is installed but not accessible for this user. Ensure Docker is running and permissions are configured."
}

docker build -t $imageName .

docker rm -f $containerName | Out-Null

docker run -d `
  --name $containerName `
  -p 8000:8000 `
  --env-file .env `
  $imageName

Write-Host "Container started: $containerName"
Write-Host "Open: http://127.0.0.1:8000"
Write-Host "Health: http://127.0.0.1:8000/api/health"

# Scripts Guide

`scripts/` contains Docker helper scripts for local MVP runtime.

## Current scripts

- Linux:
- `start_linux.sh`
- `stop_linux.sh`

- macOS:
- `start_macos.sh`
- `stop_macos.sh`

- Windows PowerShell:
- `start_windows.ps1`
- `stop_windows.ps1`

## Behavior

- Start scripts build the Docker image (`pm-mvp`), remove any old container with the same name, and run a new container on port `8000`.
- Stop scripts remove the running container (`pm-mvp`).
#!/usr/bin/env bash
# Runs ON the navigators-llm Oracle VM (Ubuntu 22.04 aarch64) once it is SSH-reachable.
# Installs Docker, then FreeLLMAPI + cloudflared are pushed separately by the operator.
set -euo pipefail
echo "=== docker ==="
sudo apt-get update -qq
sudo apt-get -y -qq install docker.io docker-compose-v2 ca-certificates curl
sudo usermod -aG docker ubuntu || true
sudo systemctl enable --now docker
echo "=== freellmapi ==="
mkdir -p ~/freellmapi && cd ~/freellmapi
# docker-compose.yml, .env, freellmapi.config.json are scp'd from the PC before this runs
sudo docker compose up -d
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3001/api/ping || true)
  [ "$code" = "200" ] && { echo "router up"; break; }
  sleep 3
done
curl -s http://127.0.0.1:3001/api/ping && echo " <- ping ok"
echo "=== cloudflared ==="
curl -fsSL -o cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb
sudo dpkg -i cloudflared.deb
echo "NEXT: operator copies tunnel credentials + config.yml, then: sudo cloudflared service install"

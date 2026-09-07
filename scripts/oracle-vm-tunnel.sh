#!/usr/bin/env bash
# Installs cloudflared on the VM, restores the named tunnel credentials,
# and installs it as a system service so the tunnel survives reboots.
set -euo pipefail
curl -fsSL -o /tmp/cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb
sudo dpkg -i /tmp/cloudflared.deb
mkdir -p ~/.cloudflared
cp ~/upload/678e8ef4-0899-469a-a3fe-954e4f1bb896.json ~/.cloudflared/ 2>/dev/null || true
cp ~/upload/config.yml ~/.cloudflared/config.yml
sudo mkdir -p /etc/cloudflared
sudo cp ~/.cloudflared/678e8ef4-0899-469a-a3fe-954e4f1bb896.json /etc/cloudflared/
sudo cp ~/.cloudflared/config.yml /etc/cloudflared/config.yml
sudo sed -i 's|C:\\Users\\kazim\\.cloudflared\\678e8ef4-0899-469a-a3fe-954e4f1bb896.json|/etc/cloudflared/678e8ef4-0899-469a-a3fe-954e4f1bb896.json|' /etc/cloudflared/config.yml
sudo cloudflared service install 2>&1 | tail -2
sleep 8
sudo systemctl is-active cloudflared

#!/usr/bin/env bash
# Restores the PC's FreeLLMAPI data volume onto the VM: stop, wipe, untar, start.
set -euo pipefail
cd ~/freellmapi
sudo docker compose down
sudo docker run --rm -v freellmapi_freellmapi-data:/data -v ~/upload:/backup alpine sh -c "rm -rf /data/* && tar xzf /backup/freellmapi-data.tgz -C /data"
sudo docker compose up -d
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3001/api/ping || true)
  [ "$code" = "200" ] && { echo "router up after restore"; exit 0; }
  sleep 3
done
echo "router did not come back"
exit 1

#!/usr/bin/env bash
# Moves the .env into place and starts the FreeLLMAPI stack on the VM.
set -euo pipefail
mv ~/freellmapi_tmp_upload/.env ~/freellmapi/.env 2>/dev/null || true
ls -la ~/freellmapi/ | grep -E "env|compose|config"
cd ~/freellmapi
sudo docker compose up -d

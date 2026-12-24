#!/bin/sh
set -eu
cd "$(dirname "$0")"
echo "Open http://localhost:8081 in your browser."
exec python3 -m http.server 8081 --bind 127.0.0.1

#!/bin/zsh
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ ! -d node_modules ]]; then npm install; fi
node configure.js
if ! curl -fsS "http://127.0.0.1:8467/api/info" >/dev/null 2>&1; then
  node server.js &
  pid=$!
  for i in {1..60}; do
    if curl -fsS http://127.0.0.1:8467/api/info >/dev/null 2>&1; then break; fi
    sleep 0.2
  done
fi
open 'http://127.0.0.1:8467/?live'
if [[ -n "$pid" ]]; then wait "$pid"; fi

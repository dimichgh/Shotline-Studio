#!/bin/zsh
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
[[ -d node_modules ]] || npm install
exec codex -c "mcp_servers.shotline.command=\"$(which node)\"" -c "mcp_servers.shotline.args=[\"$PWD/mcp.js\"]" -c 'mcp_servers.shotline.tool_timeout_sec=1200' "$@"

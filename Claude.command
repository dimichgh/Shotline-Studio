#!/bin/zsh
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$PATH"
[[ -d node_modules ]] || npm install
node configure.js
exec claude --mcp-config "$PWD/.mcp.json" "$@"

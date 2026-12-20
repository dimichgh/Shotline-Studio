import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const here = fileURLToPath(new URL(".", import.meta.url)),
  script = join(here, "mcp.js");
mkdirSync(join(here, ".codex"), { recursive: true });
const settings = join(here, ".codex/config.toml"),
  claude = join(here, ".mcp.json");
const config = { command: process.execPath, args: [script] };
if (
  existsSync(settings) &&
  !readFileSync(settings, "utf8").startsWith("# Shotline launcher")
)
  throw Error("Existing Codex config. Keep it and add the MCP entry manually.");
let json = existsSync(claude)
  ? JSON.parse(readFileSync(claude))
  : { mcpServers: {} };
json.mcpServers.shotline = { type: "stdio", ...config };
writeFileSync(claude, JSON.stringify(json, null, 2));
writeFileSync(
  settings,
  "# Shotline launcher\n[mcp_servers.shotline]\ncommand = " +
    JSON.stringify(config.command) +
    "\nargs = " +
    JSON.stringify(config.args) +
    "\nstartup_timeout_sec = 30\ntool_timeout_sec = 1200\n",
);
console.log("Configured project-scoped launchers in " + here);

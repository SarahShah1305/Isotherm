# MCP clients

Build first with `npm run build`. MCP configuration formats change; check each client's current docs and record the date/version tested.

## Isotherm MCP

Claude Code: `claude mcp add isotherm -- node /absolute/path/to/isotherm/dist/mcp/server.js`.

Cursor: add an `mcpServers.isotherm` entry to `.cursor/mcp.json`, using the absolute built server path. Codex: configure `~/.codex/config.toml` with `[mcp_servers.isotherm]` and `command = "node"`, `args = ["/absolute/path/to/isotherm/dist/mcp/server.js"]`.

The server exposes `generate_heat_brief`, `compare_locations`, `best_time_window`, and `list_verticals`. It currently uses the offline MockProvider.

## External MCPs

- **FortyGuard community MCP (`fortyguard-mcp`)**: A community PyPI package appears to be maintained by an individual; it is not confirmed as official FortyGuard software. Before use, review its source and confirm its origin because it handles your API key. The project description lists Python 3.11+, `fortyguard-mcp setup`, `--doctor`, `--where`, and a `uvx --from git+https://github.com/mohamedxadel/fortyguard-mcp fortyguard-mcp` run pattern. This repository does not install or invoke it.
- **GitHub MCP**: repo, issue, and PR tasks.
- **Filesystem MCP**: scope access to `./out` only.
- **Fetch or Playwright MCP**: read a prospect's public website for research.
- **Context7**: look up current library docs while coding.
- **MCP Inspector**: run `scripts/run-inspector.sh` after building.

Use least-privilege permissions, read-only tokens where possible, and sandbox filesystem tools to intended folders.

| FortyGuard community MCP | Isotherm MCP |
|---|---|
| External community project; origin and maintenance require user review | This repository's TypeScript server, named `isotherm` |
| Python package; may manage API credentials | Local stdio server using this project's provider interface |
| Do not install before reviewing source | Mock-backed currently; real API support waits for verified docs |

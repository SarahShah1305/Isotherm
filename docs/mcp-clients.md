# MCP clients

Build first with `npm run build`. MCP configuration formats change; check each client's current docs and record the date/version tested.

## Isotherm MCP

Claude Code: `claude mcp add isotherm -- node /absolute/path/to/isotherm/dist/src/mcp/server.js`.

Cursor: add an `mcpServers.isotherm` entry to `.cursor/mcp.json`, using the absolute built server path. Codex: configure `~/.codex/config.toml` with `[mcp_servers.isotherm]` and `command = "node"`, `args = ["/absolute/path/to/isotherm/dist/src/mcp/server.js"]`.

The server exposes `generate_heat_brief`, `compare_locations`, `best_time_window`, and `list_verticals`. It currently uses the offline MockProvider.

For n8n's remote MCP Client Tool, use the optional local Streamable HTTP adapter: set `ISOTHERM_WEBHOOK_SECRET`, then run `npm run build && npm run start:mcp:http`. It serves `http://localhost:3001/mcp` and requires the `x-isotherm-secret` header. The adapter exposes the same mock-backed tools; keep it on a trusted local network.

## Official FortyGuard remote MCP

The official docs currently list `https://tos-mcp.app.fortyguard.com/mcp`, Streamable HTTP, and `Authorization: Bearer <FORTYGUARD_API_KEY>`. Its `env_params` tool is direct and takes latitude, longitude, reference temperature, date/time selection, and optional analyses. The published docs don't specify the complete nested time selection or result schema needed for Isotherm's provider contract. This project does not connect to it from the pipeline until those schemas are verified. Check the [current official tool docs](https://docs-api.fortyguard.com/docs/mcp-tools) before using it.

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

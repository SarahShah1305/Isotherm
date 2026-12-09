# Isotherm workflows for local n8n

Run n8n locally with `npx n8n` or the official Docker image. Import these JSON files from the n8n editor. These workflows were not run in n8n; import them into your installed version and repair version-specific fields as needed.

## Credentials and setup

- Build and start Isotherm HTTP service with `npm run build` and `ISOTHERM_WEBHOOK_SECRET=your-local-secret npm run start:http` (listens on port 3000 by default). Set the same secret in n8n.
- For `mcp-agent-demo.workflow.json`, also run `ISOTHERM_WEBHOOK_SECRET=your-local-secret npm run start:mcp:http` (port 3001, Streamable HTTP at `/mcp`). Configure the MCP Client Tool with a Generic Header Auth credential whose header is `x-isotherm-secret`. The stdio MCP server remains the preferred transport for Claude Code, Cursor, and Codex.
- Create an n8n Header Auth credential if you prefer credential storage. Use the header name `x-isotherm-secret`; never put the secret in a committed workflow export. The examples currently use an environment expression as a placeholder; ensure your n8n configuration permits it.
- Isotherm generation uses mock mode by default. Slack, email, and Google Sheets are optional and not required by the files here. The default notification/log path is the n8n execution log/console. Local JSONL run records are written by Isotherm to `out/runs.jsonl`.
- No FortyGuard credential is needed for mock workflows.

## Workflows

- `isotherm.workflow.json`: webhook → HTTP generation → response shape check → human Wait step → approval HTTP call → console log, with a failure output.
- `mcp-health-monitor.workflow.json`: daily schedule and manual webhook → mock generation → response shape/latency validation → console log, with a failure output. The LLM summary and notification integrations are optional additions.
- `mcp-agent-demo.workflow.json`: AI Agent with local Ollama and an MCP Client Tool targeting the Isotherm HTTP MCP bridge, plus an optional MCP Server Trigger example.

The MCP Client Tool supports remote MCP servers; the MCP Server Trigger exists in n8n docs. Exact node parameter schemas change across releases. After import, select the MCP transport and URL using your installed node UI, connect credentials/model nodes, and verify HTTP/MCP URLs from n8n's network namespace. A container may need `host.docker.internal` rather than `localhost`. Ollama must be installed locally with the `llama3.2` model pulled; this keeps the AI Agent example on a free local model.

## Import checklist

1. Confirm the node types are available in your n8n version.
2. Repair node parameters/versions flagged during import.
3. Set the webhook secret in n8n's environment and in the local Isotherm service.
4. Replace the Wait node's generated resume URL with a real approval UI/decision step before enabling it; the sample is a manual gate.
5. Test on mock mode and inspect each execution before activating.

No workflow JSON was claimed as tested in a running n8n instance. Node names/types and parameters target the n8n 1.x built-in workflow model as a starting point, not a pinned release.

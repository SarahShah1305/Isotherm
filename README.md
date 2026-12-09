# Isotherm

Isotherm is an open-source demo project by Syeda Sara Shah for the FortyGuard AI Automation Intern application. It helps sales and developer-relations teams turn site locations into a branded, printable heat brief and a human-reviewed outreach email draft.

An **isotherm** is a line connecting points of equal temperature. Isotherm uses this idea to make local temperature context easier to explore.

## What it does

- Accepts a company and up to five public site coordinates.
- Runs a provider-backed pipeline, computes simple deterministic insights, and attaches provenance to every reading.
- Renders a self-contained HTML brief and a Markdown email draft. It never sends email.
- Defaults to fixture-based mock readings, so the demo runs without keys or paid services.
- Provides a local CLI, Fastify webhook approval flow, and stdio MCP tools.

**FortyGuard status:** official documentation confirms its REST base URL/header and describes an MCP `env_params` tool. Community projects report additional fields and costs, but those reports are not treated as the official contract. The exact `date_time` and result schemas needed for robust mapping remain unknown, so the real provider is intentionally not implemented. See [verified findings](docs/fortyguard-api-findings.md) and the separately labeled [compiled notes](docs/fortyguard-notes.md); do not put an API key in `.env` expecting real API calls until that work is complete.

## Architecture

```mermaid
flowchart LR
  Input[Prospect + sites] --> Pipeline[Zod validated pipeline]
  Provider[MockProvider] --> Pipeline
  Pipeline --> Insights[Deterministic insights]
  Insights --> Grounding[Provenance + number checks]
  Grounding --> Brief[Printable HTML + email draft]
  Pipeline --> MCP[Isotherm MCP tools]
  Pipeline --> HTTP[Webhook + approval gate]
  HTTP --> Log[JSONL run log]
```

All future FortyGuard-specific code belongs in `src/fortyguard/`, behind `TemperatureProvider`.

## macOS quick start

Requires Node.js 20+ and npm.

```sh
git clone https://github.com/SarahShah1305/Isotherm.git
cd Isotherm
npm install
cp .env.example .env
npm test
npm run lint
npm run build
npm run demo
```

The demo runs in mock mode and writes HTML, JSON, and an email draft under `./out/<runId>/`.

## CLI

After `npm run build`, use `npx isotherm generate --company "Example Logistics" --website https://example.com --vertical logistics`. Add one or more `--site "Name,latitude,longitude"` flags to override the inferred demo site (maximum five). Supported verticals: `logistics`, `construction`, and `events`. `isotherm verticals` lists them. `isotherm scaffold --vertical logistics --out ./new-demo` creates a small standalone mock-data demo.

`isotherm check-api` currently explains that API verification is incomplete. No request is made.

## FortyGuard key and credit discipline

Official key setup: [FortyGuard free key page](https://docs-api.fortyguard.com/docs/generate-free-key). Obtain a key yourself in your browser and store it in `.env`; this project will never request or generate a key. The CLI loads `.env` and uses `FORTYGUARD_API_KEY` only for `isotherm check-api`, which connects to the official remote MCP and lists available tools. It does not invoke `env_params` or another analysis tool. Brief generation remains mock-backed, even when a key is present, because the real reading response schema is still incomplete.

When real support is completed, add response caching, a call budget, dry-run planning, bounded retry/poll behavior, and explicit approval before any billable data call. Until then, demo with `MockProvider`; generation consumes no API credits.

## Webhook server and approval

```sh
npm run build
ISOTHERM_WEBHOOK_SECRET='set-a-local-secret' npm run start:http
```

`POST /webhook/generate` and `POST /webhook/approve` require `x-isotherm-secret`. The generate endpoint creates brief files and an approval token. Approval only records an in-memory state; `sendEmail()` throws even after approval because actual email delivery is out of scope. Runs are appended to `out/runs.jsonl`.

## MCP

The local stdio server offers `generate_heat_brief`, `compare_locations`, `best_time_window`, and `list_verticals`, all backed by the mock provider. Build first, then configure the absolute path in [.mcp.json](.mcp.json). For n8n's remote MCP Client Tool, run `ISOTHERM_WEBHOOK_SECRET=... npm run start:mcp:http`; it exposes the same tools through a local Streamable HTTP adapter protected by `x-isotherm-secret`. See [MCP client setup](docs/mcp-clients.md) and [n8n setup](n8n/README.md). Check each client's current configuration documentation; formats change.

## Verticals

Add a YAML file under `verticals/` with an id, display name, temperature threshold, sensitive hours, tone, recommendations, and email subject. Zod validates it at load time. The pipeline test proves a new vertical can be loaded from a new YAML file alone.

## Limitations

- Mock fixture readings are illustrative, not forecasts or safety guidance.
- Site inference is a placeholder public-site coordinate and must be replaced with reviewed site locations before use.
- Real FortyGuard API/MCP integration, provider caching/budget guard, optional LLM providers, and full max-call/dry-run behavior remain incomplete.
- n8n workflow JSON is a starting point and has not been imported into a live n8n instance.

## What I would improve next

1. Complete the provider against the full official `env_params` input and response schema.
2. Add disk response caching, credit-aware budget controls, and a real one-call API check.
3. Add optional local Ollama narrative support and a thoroughly guarded hosted LLM adapter.
4. Import and exercise the n8n workflows against a pinned local n8n release.
5. Add better site research with explicit public-source citations and user review.

## Author

Syeda Sara Shah · [GitHub: SarahShah1305](https://github.com/SarahShah1305)

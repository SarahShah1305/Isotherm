# Isotherm

Isotherm is an open-source demo project. It helps sales and developer-relations teams turn site locations into a branded, printable heat brief and a human-reviewed outreach email draft.

An **isotherm** is a line connecting points of equal temperature. Isotherm uses this idea to make local temperature context easier to explore.

## What it does

- Accepts a company and up to five public site coordinates.
- Runs a provider-backed pipeline, computes simple deterministic insights, and attaches provenance to every reading.
- Renders a self-contained HTML brief with three report-wide visualizations: an hourly profile for all included sites, an overall low/mean/peak range plot, and a threshold sample split. Multi-site briefs add a site-mean comparison. The report includes the sample window, retrieval time, and per-reading provenance. It also writes a Markdown email draft and never sends email.
- Defaults to fixture-based mock readings, so the demo runs without keys or paid services.
- Provides a local CLI, Fastify webhook approval flow, and stdio MCP tools.

**FortyGuard coverage:** FortyGuard's official quickstart repository says the API currently covers locations in the United States only; locations outside the U.S. may return errors or empty results. Availability still depends on location, date, endpoint, and data source. An API key grants account/plan access; it does not expand geographic coverage. See the [official quickstart coverage notes](https://github.com/FortyGuard-Tech/temperature-api-quickstart#useful-things-to-know).

**What this project does today:** a company name is used as the brief title only. Isotherm does not search a company, look up its HQ, discover offices, or read the website. Add site coordinates with `--site`; until live provider support is complete, mock readings only cover the Seattle–Tacoma fixture and other coordinates are rejected. The brief labels its 12 fixture samples as an illustrative rolling hourly profile; their timestamps are for chart display and are not real observation dates. The key check only verifies remote MCP access and lists tools. The real reading provider remains unfinished; see [API findings](docs/fortyguard-api-findings.md) and [compiled notes](docs/fortyguard-notes.md).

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

After `npm run build`, use `npx isotherm generate --company "Example Logistics" --vertical logistics --site "Seattle Hub,47.6062,-122.3321"`. Repeat `--site` for up to five known locations, but the current mock fixture is only usable near Seattle–Tacoma. `--website` is accepted as input metadata but is not fetched or searched. Supported verticals: `logistics`, `construction`, and `events`. `isotherm verticals` lists them. `isotherm scaffold --vertical logistics --out ./new-demo` creates a small standalone mock-data demo.

`npx isotherm check-api` opens an authenticated connection to FortyGuard's official MCP endpoint and requests its tool list. It does not call an analysis tool or request temperature data. This transmits your key to FortyGuard for authentication, but does not submit a billable analysis job.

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

1. Add a user-reviewed company/site research step and let the user confirm coordinates before requesting data.
2. Complete the provider against the full official `env_params` input and response schema.
3. Add disk response caching, credit-aware budget controls, and explicit per-call approval.
4. Add optional local Ollama narrative support and a thoroughly guarded hosted LLM adapter.
5. Import and exercise the n8n workflows against a pinned local n8n release.

## Author

Syeda Sara Shah · [GitHub: SarahShah1305](https://github.com/SarahShah1305)

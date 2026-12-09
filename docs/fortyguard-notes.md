# FortyGuard API notes

Compiled December 10, 2026 from search-indexed snippets of the official docs and public GitHub projects that call the API. The official docs are JavaScript-rendered and could not be read directly in this environment. These notes label the evidence:

- **OFFICIAL-SNIPPET**: seen in a search snippet of official docs or a FortyGuard-linked page.
- **COMMUNITY**: reported by public third-party projects. Plausible, but verify.
- **UNKNOWN**: not found. Do not guess; capture a real response first.

No API key is included. Never add one.

## Base URL and authentication

- REST base URL `https://api.fortyguard.com` — **COMMUNITY**, consistent across projects and a community MCP package default.
- REST header `api-key: YOUR_API_KEY`, with `Content-Type: application/json` and `Accept: application/json` — **COMMUNITY**. The official docs sidebar lists a separate Authentication page.
- MCP authentication is `Authorization: Bearer <key>`, not `api-key` — **COMMUNITY**. The official docs have a separate MCP Authentication page.
- Official remote MCP endpoint `https://tos-mcp.app.fortyguard.com/mcp`, Streamable HTTP — reported by an evaluation repo; verify the current connection details before use.
- A PyPI package named `fortyguard-mcp` (Python 3.11+) is a third-party wrapper maintained by an individual, not the official MCP. Do not run it before reviewing its source.

## Endpoints seen

| Endpoint | Purpose | Evidence |
|---|---|---|
| `POST /v1/heatmap` | AOI tile temperatures, roughly 100 m granularity, GeoJSON and summary statistics; exceedance analytic mentioned | COMMUNITY |
| `POST /v1/env_params` | Environmental parameters for a point: heat index, apparent temperature, wet-bulb, humidity, wind, precipitation, air quality, methane, CO₂, solar irradiance | COMMUNITY; endpoint existence also appeared in an OFFICIAL-SNIPPET |
| `POST /v1/heat_intelligence` | Heat intelligence report | COMMUNITY |
| `GET /v1/status/{activity_id}` | Poll an async job | COMMUNITY |
| Credits usage GET endpoint | Plan and balance | OFFICIAL-SNIPPET; exact path UNKNOWN |
| Free API key POST page | Manual key creation | OFFICIAL-SNIPPET; exact API path UNKNOWN. Generate the key manually in a browser. |
| Temperature-Aware Routing POST | Listed in docs sidebar | OFFICIAL-SNIPPET; details UNKNOWN |

## Async behavior reported by community projects

Community projects report that submitting a job returns an `activity_id`, followed by polling `GET /v1/status/{activity_id}` until `Completed`. A submit response seen in one project was `{ error, status_code, message, data: { activity_id } }`. A status response seen there was `{ error, status_code, message, data: { activity_id, status, result: { metadata: { timezone, timezone_offset_hours, time_range: { start, end } }, ... } } }`.

Reported polling examples use about two seconds between polls, up to about 30 attempts, and a 90 second overall timeout; one heatmap example needed about six polls. These timings and shapes are **unverified community reports** and must not be treated as official client behavior.

## `env_params` request and response reports

Community projects report these fields:

- Location: `latitude` and `longitude`. Whether `lat`/`lng` or a `point` array are accepted or required is UNKNOWN.
- `temperature`: reportedly required in Celsius. Do not supply a guessed value.
- `date_time`: reportedly an object with `filter_type` (value `1` seen), `start_date` (`YYYY-MM-DD`), and `start_time` (`HH:MM`). Other filter types, end date/time, and range shape are UNKNOWN.

Community projects report 24 hour arrays for heat index, apparent temperature, wet-bulb temperature, humidity, wind speed, precipitation, air quality (AQI, PM2.5, PM10, NO2, CO, O3, SO2), methane, CO₂, and solar irradiance (GHI, DNI, DHI). Exact field names, nesting, array lengths, and units are UNKNOWN. Capture a real response and derive the schema from it.

## Chaining, units, coverage, and costs reported by community projects

- `env_params` reportedly requires a Celsius `temperature`. One community project calls `/v1/heatmap` first, takes its mean temperature, then calls `/v1/env_params`. That would be two async jobs per site, but is not verified and must not be implemented as fact.
- Heatmap and `env_params` reportedly use Celsius; `heat_intelligence` reportedly expects Fahrenheit. Verify before use.
- Missing values reportedly appear as `null`; never treat null as zero. GeoJSON uses `[longitude, latitude]` coordinate order.
- Strongest coverage is reported in US locations; coverage elsewhere is UNKNOWN.
- Official snippets describe Basic and Premium plans with endpoint-specific limits. Community reports say credits are charged per successful task and polling is free, and exhausted credits may return 402 while bad keys return 401/403. These details are unverified. Numeric rate limits, per-call costs, and free-tier allowance are UNKNOWN.

## Gaps to close with a captured response

1. Full `date_time` options and validation rules.
2. Full `env_params` output schema (field names, units, array lengths).
3. `heatmap` request body (AOI format) and response schema.
4. Credits charged per call and free-tier balance.
5. Rate limits and maximum AOI size.
6. Error response format.

## Safe capture procedure

1. Put your manually generated key in ignored `.env` as `FORTYGUARD_API_KEY`.
2. Write a script that asks for confirmation before each billable POST.
3. Use a single US point (for example Phoenix, Arizona) and a past date likely to have data.
4. Save the submit response, one status poll, and final completed result under `docs/samples/` after removing anything sensitive.
5. Check credits before and after to learn the cost.
6. Generate Zod schemas from saved samples. Mark single-sample fields optional.

## Sources

Official indexed introduction: https://docs-api.fortyguard.com/docs/introduction

Community shape/behavior references (not official sources):

- https://github.com/abhinav21s/Heat-Shield
- https://github.com/FarahHanif723/FortyGuard-Solar-Analytics-main
- https://github.com/achrafh17/fortyguard-product-evaluation
- https://github.com/TheGoodDevil00/fortyguard-api-mcp-assessment
- https://github.com/iskandory/fortyguard-hackathon26
- https://github.com/Abongile21/backend
- https://pypi.org/project/fortyguard-mcp/

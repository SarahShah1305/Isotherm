# FortyGuard API findings

Reviewed 2026-12-11 from the official quickstart, documentation pages, and the user-supplied notes in [fortyguard-notes.md](fortyguard-notes.md). Some documentation pages are JavaScript-rendered; the official quickstart repository provides additional readable contract details. Community reports remain labeled as unverified and are not implemented as facts.

Official sources:

- [Introduction](https://docs-api.fortyguard.com/)
- [REST quickstart](https://docs-api.fortyguard.com/docs/quickstart)
- [FortyGuard MCP quickstart](https://docs-api.fortyguard.com/docs/mcp-quickstart)
- [MCP available tools](https://docs-api.fortyguard.com/docs/mcp-tools)
- [MCP authentication](https://docs-api.fortyguard.com/docs/mcp-authentication)
- [MCP troubleshooting](https://docs-api.fortyguard.com/docs/mcp-troubleshooting)
- [Official REST quickstart repository](https://github.com/FortyGuard-Tech/temperature-api-quickstart)
- [Official FortyGuard QGIS client](https://github.com/FortyGuard-Tech/qgis-fortyguard-heatmap)
- [Free API key page](https://docs-api.fortyguard.com/docs/generate-free-key)

## Verified from official snippets

- REST examples use `https://api.fortyguard.com` and `api-key: YOUR_API_KEY`.
- The REST quickstart describes POST task submission returning `data.activity_id`, then GET `/v1/status/{activity_id}` polling. It lists Processing, Completed, Failed and HTTP 400/422, 401, 403, 404, 429, and 500 behaviors. Credits are deducted after successful task completion. The generic description does not establish that every endpoint is asynchronous.
- The official remote MCP endpoint is `https://tos-mcp.app.fortyguard.com/mcp`, using Streamable HTTP and `Authorization: Bearer <FORTYGUARD_API_KEY>`.
- The MCP catalog lists `env_params`, `heatmap`, `heatmap_read`, `report`, `report_read`, `satellite`, `streetview`, `temperature_routing`, and `temperature_routing_read`.
- `env_params` is direct on the MCP interface and lists latitude, longitude, reference temperature, date/time selection, and optional analysis inputs. Its output can include apparent temperature, wet-bulb temperature, relative humidity, precipitation, cloud cover, air quality, and solar irradiance when available. Availability depends on location, date, plan, and data.
- FortyGuard's official quickstart repository states that current API geographic coverage is U.S.-only across its endpoints; points/polygons outside the United States may return errors or empty results. This is geographic service coverage, separate from the API key's plan/account entitlements. Availability inside the U.S. still depends on the endpoint, location, date, and data source.
- The official REST quickstart documents `POST /v1/heatmap` with a GeoJSON polygon AOI, dates, filter type, and granularity, and documents task submission followed by status polling. A temperature heatmap returns per-tile average/minimum/maximum temperature fields and summary statistics. The exact output should still be Zod-validated against captured responses before being consumed by Isotherm.
- The official quickstart describes a catalog from 2021 to today, but this does not guarantee data for the newest date. FortyGuard's official QGIS client says the latest one to two weeks are often unavailable. Isotherm should describe results as API-backed historical observations, not live current weather, and let the user choose a date with available data.
- The official free-key page offers a no-cost key with full Premium access to people signing up for the FortyGuard Internship Program. This is an access offer, not a promise of unlimited API use: the official quickstart says credits are deducted when a task completes. Check the user's plan and remaining credits before sending analysis jobs; do not infer a free recurring allowance or a universal per-job price from this offer.
- A company name or website is not a FortyGuard temperature request. Isotherm must first obtain approved site coordinates or polygon boundaries; then it can make a request for each selected site/area and date. U.S.-wide coverage means locations across the country may be supported, not that one API call searches the country or discovers all of a company's offices.
- Current Isotherm behavior: `isotherm generate` is still mock-backed even if `FORTYGUARD_API_KEY` is set. `isotherm check-api` authenticates to the official MCP service and lists tools, but does not fetch temperature data. No live analysis call has been made by Isotherm.
- MCP async pairs listed officially: `heatmap` → `heatmap_read`, `report` → `report_read`, and `temperature_routing` → `temperature_routing_read`.
- User-supplied indexed snippets report that `POST /v1/env_params` exists, but its full REST request/response shape is not available.

## Community reports (not implemented as fact)

Public projects report additional endpoint shapes, async behavior, 24-hour result arrays, possible required Celsius `temperature`, polling intervals, a heatmap→environment chaining pattern, per-site call counts, costs, coverage, and possible HTTP 402 responses. These reports may be useful leads but are not verified contracts. See [the notes](fortyguard-notes.md) for each report and its source.

## Still unknown for this project

- Full `date_time` structure, filters, timezone rules, and validation.
- Whether REST `env_params` accepts latitude/longitude, `lat`/`lng`, a point array, or additional fields; the reported `temperature` input is community-only.
- Complete `env_params` response schema, units, array lengths, and stable ambient temperature field.
- Full `heatmap` AOI body/result schema and the exact REST environmental endpoint behavior.
- Endpoint-specific credit cost, free-tier allowance, rate limits, retry headers, and whether 402 is used.
- A verified hourly forecast/history provider contract for this project.
- The full current geographic coverage map and any U.S. subregions with endpoint-specific gaps.
- Per-request credit cost and the remaining balance for this user's key; read these from the account/usage endpoint before a live run.

The FortyGuard client in `src/fortyguard/client.ts` currently performs only authenticated remote MCP initialization and `tools/list` for `isotherm check-api`. It does not invoke analysis tools. Generation still uses `MockProvider`. A real reading integration needs a captured, redacted sample response and schema verification before implementation. Do not make billable POST calls until the user confirms the specific call.

## Optional office research with Gemini

Gemini is not required to use the FortyGuard API. It could be added as an optional research step that proposes public office locations and returns source links for human review. It cannot guarantee a complete or accurate office list. Do not pass unreviewed model output directly into billable FortyGuard requests. Google currently offers free Gemini API token tiers for some models, but Google Search grounding availability and cost depend on model and billing tier; verify the current [Gemini API pricing page](https://ai.google.dev/gemini-api/docs/pricing) before enabling grounded web search. A no-extra-service-cost first version should accept user-provided site coordinates or a reviewed local CSV.

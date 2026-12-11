# FortyGuard API findings

Reviewed 2026-12-10 from the readable official search-index snippets and the user-supplied notes in [fortyguard-notes.md](fortyguard-notes.md). The documentation site is JavaScript-rendered and most pages could not be read directly. All community project reports are labeled as unverified in the notes and are not implemented as facts.

Official sources:

- [Introduction](https://docs-api.fortyguard.com/)
- [REST quickstart](https://docs-api.fortyguard.com/docs/quickstart)
- [FortyGuard MCP quickstart](https://docs-api.fortyguard.com/docs/mcp-quickstart)
- [MCP available tools](https://docs-api.fortyguard.com/docs/mcp-tools)
- [MCP authentication](https://docs-api.fortyguard.com/docs/mcp-authentication)
- [MCP troubleshooting](https://docs-api.fortyguard.com/docs/mcp-troubleshooting)

## Verified from official snippets

- REST examples use `https://api.fortyguard.com` and `api-key: YOUR_API_KEY`.
- The REST quickstart describes POST task submission returning `data.activity_id`, then GET `/v1/status/{activity_id}` polling. It lists Processing, Completed, Failed and HTTP 400/422, 401, 403, 404, 429, and 500 behaviors. Credits are deducted after successful task completion. The generic description does not establish that every endpoint is asynchronous.
- The official remote MCP endpoint is `https://tos-mcp.app.fortyguard.com/mcp`, using Streamable HTTP and `Authorization: Bearer <FORTYGUARD_API_KEY>`.
- The MCP catalog lists `env_params`, `heatmap`, `heatmap_read`, `report`, `report_read`, `satellite`, `streetview`, `temperature_routing`, and `temperature_routing_read`.
- `env_params` is direct on the MCP interface and lists latitude, longitude, reference temperature, date/time selection, and optional analysis inputs. Its output can include apparent temperature, wet-bulb temperature, relative humidity, precipitation, cloud cover, air quality, and solar irradiance when available. Availability depends on location, date, plan, and data.
- FortyGuard's official quickstart repository states that current API geographic coverage is U.S.-only across its endpoints; points/polygons outside the United States may return errors or empty results. This is geographic service coverage, separate from the API key's plan/account entitlements. Availability inside the U.S. still depends on the endpoint, location, date, and data source.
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

The FortyGuard client in `src/fortyguard/client.ts` currently performs only authenticated remote MCP initialization and `tools/list` for `isotherm check-api`. It does not invoke analysis tools. Generation still uses `MockProvider`. A real reading integration needs a captured, redacted sample response and schema verification before implementation. Do not make billable POST calls until the user confirms the specific call.

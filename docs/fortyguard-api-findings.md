# FortyGuard API findings

Reviewed 2026-12-10 from the official documentation site. Sources:

- [Introduction](https://docs-api.fortyguard.com/)
- [REST quickstart](https://docs-api.fortyguard.com/docs/quickstart)
- [FortyGuard MCP quickstart](https://docs-api.fortyguard.com/docs/mcp-quickstart)
- [MCP available tools](https://docs-api.fortyguard.com/docs/mcp-tools)
- [MCP authentication](https://docs-api.fortyguard.com/docs/mcp-authentication)
- [MCP troubleshooting](https://docs-api.fortyguard.com/docs/mcp-troubleshooting)

## Verified

- REST API base shown in official examples: `https://api.fortyguard.com`.
- REST API key header: `api-key: YOUR_API_KEY`.
- REST calls may be asynchronous. The quickstart describes POST task submission returning `data.activity_id`, then GET `/v1/status/{activity_id}` polling; completed responses contain endpoint-specific result data. The documented statuses include Processing, Completed, and Failed. The generic response table lists 400/422 validation errors, 401 missing/invalid key, 403 insufficient plan access, 404 activity not found/temporarily unavailable, 429 rate limited, and 500 server error. Credits are deducted after successful task completion. This generic flow does not establish that every endpoint is asynchronous.
- The official remote MCP endpoint is `https://tos-mcp.app.fortyguard.com/mcp`, using Streamable HTTP and `Authorization: Bearer <FORTYGUARD_API_KEY>`.
- MCP tool catalog includes `env_params`, `heatmap`, `heatmap_read`, `report`, `report_read`, `satellite`, `streetview`, `temperature_routing`, and `temperature_routing_read`.
- `env_params` is documented as direct (not submit/poll) for point-level environmental conditions and raw measurements. Its listed inputs are latitude, longitude, reference temperature, date_time selection (single hour, range of hours, or single day), and optional analysis list. Documented output examples include apparent temperature, wet-bulb temperature, relative humidity, precipitation, cloud cover, air quality, and solar irradiance when available. Actual values depend on location, date, plan, and data availability.
- MCP asynchronous pairs are heatmap → heatmap_read, report → report_read, and temperature_routing → temperature_routing_read.

## Still unknown for this project

- The MCP page lists `date_time` conceptually but does not document its nested fields, enumerations, timezone rules, or full JSON schema.
- No complete `env_params` result schema or stable field for the ambient temperature value was available. Therefore Isotherm cannot safely convert this tool response into its `Reading` shape yet.
- The precise REST environmental-parameters endpoint and its request/response schema were not verifiable from the pages retrieved. The REST quickstart describes asynchronous tasks generically but does not provide those details for the environmental endpoint.
- Per-endpoint free-tier credit costs, rate limits, retry headers, and an HTTP 402 behavior were not verified. The REST quickstart does not list 402; do not assume it.
- Although some API operations are asynchronous, `env_params` is documented as direct on the MCP interface. There is no verified hourly forecast/history provider contract for this project.

No real FortyGuard HTTP or MCP client is implemented. All provider-specific logic remains under `src/fortyguard/`; current demo generation uses `MockProvider`. Before implementation, provide the full official `env_params` input schema and representative output (redacted of secrets) in `docs/fortyguard-notes.md`, or verify it in a real MCP `tools/list` session.

# Isotherm architecture

```mermaid
sequenceDiagram
  participant User
  participant CLI as Isotherm CLI
  participant Core as Pipeline
  participant Provider as MockProvider
  participant Grounding
  participant Render as HTML/Email renderer
  User->>CLI: prospect + vertical
  CLI->>Core: validated Prospect
  Core->>Provider: hourly(site)
  Provider-->>Core: Reading + provenance
  Core->>Grounding: deterministic facts + narrative
  Grounding-->>Core: verified narrative
  Core->>Render: Brief
  Render-->>User: HTML brief + draft email
```

All provider work is behind `TemperatureProvider`. The current provider is local fixture based. `Brief.sources` and every `Reading.provenance` include a request id, fetched timestamp, endpoint marker, parameters, source, and cache flag.

The Fastify webhook requires `x-isotherm-secret`, saves files under `out/<runId>`, and appends a JSONL run record. Approval changes an in-memory run flag only; email delivery always remains a stub that throws.

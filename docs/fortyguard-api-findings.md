# FortyGuard API findings

## Verified

The documentation site at https://docs-api.fortyguard.com was opened on 2026-12-10. The response contained only the page title and URL; no API documentation was readable in this environment.

## Unknown

Base URL, authentication header/format, endpoints, request parameters, response schemas, request IDs, rate limits, credit costs, error response bodies, and synchronous versus asynchronous behavior are all unverified. No FortyGuard-specific HTTP implementation has been added. Add official documentation to `docs/fortyguard-notes.md` before implementing `src/fortyguard/client.ts`.

The publicly suggested URL and status-code behavior in the project request remain unconfirmed and are not used as implementation assumptions.

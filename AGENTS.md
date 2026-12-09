# Isotherm contributor guidance

## Commands

- Install: `npm install`
- Test: `npm test`
- Lint: `npm run lint`
- Build: `npm run build`
- Mock demo: `npm run demo`
- HTTP service: `npm run build && npm run start:http`

## Conventions

- TypeScript, Node.js 20+, ESM, strict mode, npm, Vitest, ESLint, Prettier, and Zod.
- Keep mock mode usable offline. Never commit `.env`, keys, cache, output, or build files.
- Never let the LLM generate temperature values; compute facts deterministically and ground numbers in reading provenance.
- All FortyGuard-specific code lives in `src/fortyguard/`. Do not guess endpoints or request/response fields; use `docs/fortyguard-api-findings.md` and official docs.
- Never send outreach email automatically. Human approval is required and actual sending is out of scope.
- Use the display name Isotherm, package/folder name isotherm, command isotherm, and MCP server name isotherm.

# Isotherm project instructions

Run `npm install`, `npm test`, `npm run lint`, `npm run build`, and `npm run demo`.

Use TypeScript ESM, strict mode, Zod at external boundaries, and mock fixtures by default. Never let the LLM generate temperature values; compute insights from provider readings and preserve provenance. All FortyGuard-specific code lives in `src/fortyguard/`; do not guess missing API fields. Never send an email automatically. Keep secrets out of source control.

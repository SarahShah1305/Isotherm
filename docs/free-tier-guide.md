# Free-tier and local-use guide

- Mock generation is entirely local and consumes no FortyGuard credits.
- FortyGuard documentation says REST task credits are deducted after successful completion, but endpoint-specific costs and limits vary. Check your dashboard and the official endpoint docs before any future real call.
- Keep `FORTYGUARD_API_KEY` in an ignored `.env` only after a real provider has been implemented and reviewed. This current build does not use that variable to make requests.
- Prefer cached responses, dry-run call plans, strict call budgets, and one-site checks when real API support is added.
- Ollama, n8n, and all project code can run locally; n8n integrations to Slack, email, and Google Sheets are optional. The n8n agent example uses a local Ollama model. Isotherm's standalone pipeline does not yet have an Ollama narrative adapter.

# AI provider: Nebius Token Factory

The API (`apps/api`) is the only component that calls the model provider. The browser never calls it and never receives the key.

- Provider: Nebius Token Factory
- Base URL: `https://api.tokenfactory.nebius.com/v1` (`NEBIUS_BASE_URL` in `.env.example`)
- Model: `NEBIUS_MODEL` (default in `.env.example`)
- Enabled only when `LLM_ENABLED=true` and `NEBIUS_API_KEY` is set. Otherwise every AI endpoint returns its deterministic result with `source: "fallback"`.
- Each request has a timeout (`LLM_TIMEOUT_MS`) and a token limit.
- AI endpoints are rate limited per client address (`AI_RATE_LIMIT_PER_MIN`, default 30 per minute).

## Data sent per AI task

| Task | Sent to the model |
|---|---|
| Companion (`POST /api/v1/ai/companion`, legacy `POST /api/coach/rephrase`) | One approved catalog line (looked up server-side from its key) and the event name. |
| Quest plan (`POST /api/v1/ai/quest-plan`) | Approved item ids, per-item first-try rates and attempt counts, allowed activity types, Focus constraints, item-count limits. |
| Report introduction (`POST /api/v1/sessions/:id/report`) | Aggregate counts (levels, answers, breaks, minutes), approved concept titles, adaptation kinds. |

## Never sent

- Player ids, session ids, report tokens, names
- Timestamps
- Free text typed by anyone
- Answers or answer text
- Content items whose review status the active Content_Policy does not permit

Decisions are stored with an input hash, the output, the source, the model, latency and any rejection reason. The raw input is not stored.

## Provider terms

Nothing below has been checked. Do not treat any of it as a statement of Nebius's actual terms.

| Topic | Status |
|---|---|
| Data retention (prompts and outputs) | UNVERIFIED — check the current Nebius terms before enabling LLM_ENABLED=true |
| Use of API data for model training | UNVERIFIED — check the current Nebius terms before enabling LLM_ENABLED=true |
| Data location and processing regions | UNVERIFIED — check the current Nebius terms before enabling LLM_ENABLED=true |
| Sub-processors | UNVERIFIED — check the current Nebius terms before enabling LLM_ENABLED=true |
| Privacy terms and data processing agreement | UNVERIFIED — check the current Nebius terms before enabling LLM_ENABLED=true |

Where to check:

- https://docs.tokenfactory.nebius.com
- https://nebius.com/legal

When the owner has verified a topic, replace its status with the finding, the date checked and the source URL.

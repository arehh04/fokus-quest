# server/ (superseded)

`apps/api` replaces this folder. The safety filter, Nebius client and the `/api/coach/rephrase` route now live in `apps/api/src`, with the same tests as Vitest files. `npm run api` and `npm run llm:check` run the new code.

These files are kept for reference and are no longer run by any script. Remove them once the owner confirms `apps/api` works.

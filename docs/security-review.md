# Security and privacy review (task 12.2)

Reviewed against the running Docker stack on the day of the CP9 work. Each line says how it was checked, so it can be repeated.

| Check | Result | How it was checked |
| --- | --- | --- |
| The AI key is not in the repository | Pass | `git grep -F "$KEY"` returned no file, and `git log --all -S"$KEY"` returned no commit. `.env` is ignored (`git check-ignore -v .env`). |
| The AI key is not in the web bundle or image | Pass | `grep -rl -F "$KEY" apps/web/dist` and the same search inside the `fokus-quest:latest` image found nothing. |
| No player id in report links | Pass | Report links are `#/report/<token>` with a random 128-bit-or-longer token. Playwright test "creates a learning report" asserts the link contains no UUID. |
| No player id in logs | Pass | `docker compose logs api` contained no UUID after a run of the end-to-end suite. The logger redacts `playerId` and `sessionId` and rewrites UUIDs in URLs to `:id`. |
| No identifying data in model requests | Pass | Prompts are built from identifiers, rates and constraints only (`questPlanPrompt.ts`, `reportPrompt.ts`, companion base line). Tests check the prompt holds no player id and no lesson text. Player and session ids are sent to the API only to record the decision and are not part of any prompt. |
| Deleting a player erases all player data | Pass | A player with a session, four events, an attempt, XP, progress and item stats was created through `POST /sync`. `DELETE /players/:id` returned 204, and every player table then held zero rows for that id (`game_events`, `play_sessions`, `level_attempts`, `xp_ledger`, `player_level_progress`, `item_stats`). `ai_decisions` and `session_reports` cascade through their foreign keys. |
| AI endpoints are rate limited | Pass | 35 calls to `/api/v1/ai/companion` from one address: the first 30 answered 400 (validation), the last five answered 429. |
| Sync cannot write another player's data | Pass | An event id used by another player is rejected `EVENT_CONFLICT`, a session owned by another player `SESSION_CONFLICT`, a reused sequence number `SEQ_CONFLICT`. Covered by `routes/sync.test.ts`. |
| The client cannot set its own rewards | Pass | Sync events carry no reward fields. The server regrades answers and computes stars and XP (`replay/`). A legacy import is validated, hash-checked and grants XP at most once. |
| Containers | Pass | api and web run read-only, with `no-new-privileges` and all capabilities dropped. The database port is not published. |

## Known limits

- Player ids are not secrets. Anyone who learns a player id can call `GET /players/:id/progress`, `POST /sync` and `DELETE /players/:id`. The ids are random UUIDs and are never shown in a URL, but there is no login. This is acceptable for a demo with anonymous data and must change before a public launch.
- A report is created once per session and keeps the facts of that moment. Later play in the same session is not added.
- The player reset deletes the server player on a best-effort basis. If the server is unreachable at that moment, local data is erased and the server rows stay until the player is deleted by another request.
- `docs/ai-provider.md` still lists the provider's retention and training terms as UNVERIFIED. Check them before sending real children's data.
- The 429 limiter is in memory per API process. Several API replicas would each allow the full limit.

# Debug log (AC-29)

State, animation and integration defects found by playing the web export in Chrome and probing the level controller. Every row has a regression test in `game/tests`.

| ID | Symptom | Cause | Fix | Regression test |
| --- | --- | --- | --- | --- |
| D-1 | In the hosted web export nothing synced. Console: `Error parsing URL: '/api/v1/players'`. | `HTTPRequest` does not accept a relative URL and the base URL is empty on web. | `ApiClient.web_origin` (set from `location.origin` in `App.start`) is used when `base_url` is empty. | `test_api_client.gd::test_empty_base_url_on_web_uses_the_page_origin` |
| D-2 | After D-1 the server had the events but the game kept them queued (`failures` rising) and logged `stream_peer_gzip` errors. | The browser already decodes gzip from nginx; Godot decoded again. | `ApiClient.make_request` sets `accept_gzip = false`. | `test_api_client.gd::test_requests_do_not_decode_gzip_a_second_time` |
| D-3 | At 360x800 the "Saved" badge sat on top of the answer buttons. | The badge had a fixed y of 690 in the 1280x720 base. | Badge anchored to the bottom-left of the window. | `test_main_flow.gd::test_sync_badge_is_anchored_to_the_bottom_of_the_window` |
| D-4 | Stuck input gate: a break opened while a board timeline was playing left the board dead after "Resume". | `LevelScreen.render()` replaced the `BoardPanel` mid-timeline. The runner died with it, `timeline_finished` never fired, `LevelController.busy` stayed true and every swap was ignored. | `render()` tells the controller the timeline is over when it replaces a busy board panel. | `test_state_probes.gd::test_a_break_opened_during_a_timeline_does_not_lock_the_board` |
| D-5 | The page's Content Security Policy blocked `JavaScriptBridge.eval` (`unsafe-eval`). The legacy progress import, the reduced-motion query and the device pixel ratio all threw. | Those three calls used `eval`. | They read `window`, `localStorage` and `matchMedia` through `JavaScriptBridge.get_interface`. The CSP keeps no `unsafe-eval`. | Found by the browser run; `web_acceptance.mjs` fails on any console error, and `web_accessibility.mjs` shows the reduced-motion flag follows the media query. |

## Probed, no defect found

- A second step list arriving while a timeline plays: `BoardView.play` drops it, `sync_to_model()` snaps the view to the model at the end, so the view converges (`test_steps_requested_while_a_timeline_runs_do_not_leave_the_view_behind`).
- Leaving a level during a timeline (`test_leaving_the_level_during_a_timeline_leaves_no_running_tween`).
- Reduced motion switched on mid-level (`test_reduced_motion_switched_on_mid_level_finishes_the_next_timeline_in_one_frame`).
- Sync while backgrounded: the sync timer uses backoff and idempotent resend (existing `SyncClient` tests); a hidden browser tab was not exercised.
- Clue-reading risk (OD-4) and touch targets on a phone: no playtest with a child or a phone happened in this run.

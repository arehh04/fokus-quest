# Architecture notes (game)

Source of truth: `mechanics.md`, `prd.md`, `architecture.md` in the migration task folder. These notes record what was built and what was verified.

## Layers

- `game/core`: match engine, rules, agents, level machine, content validation. No scene, no `Node`, no autoload (a test scans for this). The engine returns logical steps; scenes animate them.
- `game/services`: `App` autoload and its services (settings, save store, event log, API client, sync, AI client, audio, TTS, web bridge), each with a transport seam for tests.
- `game/scenes`: shell, levels, match board, hub. `TimelineRunner` plays engine steps; `sync_to_model()` compares the view with the model after each timeline; a watchdog ends a stuck timeline.
- `game/data/content_pack.json` and `game/tests/vectors/*.json` are exported from `packages/shared`; a shared test fails when they are stale.

## Trust boundary

The server validates the learning answer (`chosenItemId` compared with the expected item) and recomputes rewards from raw events; client reward fields are ignored. The client enforces board mechanics. The server does not replay the board. Nothing here is tamper-proof.

## Web hosting

`docker/game.Dockerfile` copies a web export into nginx with `docker/nginx.game.conf` (wasm MIME type, gzip, CSP with `wasm-unsafe-eval`, no `unsafe-eval`, `/api/` proxied). `window.fokusTest` exists only in the `web-debug` preset; `export.sh` fails if `debug_hook` is in a release pck, or missing from `web-debug`.

## Platform verification

| Target | Run | Result |
| --- | --- | --- |
| web, web-debug | `export.sh`, served on 8090, Chrome acceptance | pass |
| linux | `export.sh linux`, `smoke_linux.sh` (headless, 60 frames) | pass |
| android-debug | `export.sh android-debug`, `apksigner verify` | verified (v2 and v3 schemes) |
| android on a device or emulator | see "Android emulator" below | |
| windows | exported earlier in the spike; not part of this item's gate | not run |

## Android emulator

Not run (AC-21 limit). `/dev/kvm` exists, but the emulator and a system image are not installed. The download of `emulator` plus `system-images;android-34;google_apis;x86_64` was started and stopped at about 16% of the first package after roughly ten minutes (the image is another 1 GB or more), which is not a reasonable time for this run. What is recorded instead: the debug APK exports with exit 0 (55 MB, arm64-v8a and x86_64) and `apksigner verify` succeeds. Whether the APK installs and starts on a device is unverified.

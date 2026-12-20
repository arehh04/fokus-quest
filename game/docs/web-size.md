# Web export size (tooling spike, Godot 4.8-stable, debug export, single-threaded, hello scene)

| File | Raw | gzip -9 |
| --- | --- | --- |
| index.wasm | 32,196,286 bytes (30.7 MiB) | 9,519,046 bytes (9.1 MiB) |
| index.pck | 4,912 bytes | 3,091 bytes |
| index.js | 320,194 bytes | not measured |

The engine wasm dominates. A release export (later step) should be smaller. Serve `.wasm` and `.pck` with gzip and `application/wasm`.

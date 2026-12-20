# Web export size (FEAT-001 hello scene, debug template, single thread)

Measured with `bash game/tools/export.sh web` on Godot 4.8-stable.

| File | Raw | gzip |
| --- | --- | --- |
| `index.wasm` | 32,196,286 B (30.7 MiB) | 9,560,906 B (9.1 MiB) |
| `index.js` | 320,194 B | 80,336 B |
| `index.pck` | 2,896 B | n/a |
| `build/web` total | about 32 MB | about 9.7 MB |

The engine dominates. The `--export-debug` template is used by `export.sh`; the release template is smaller and is measured when the release export is added. Serve with gzip (or brotli) enabled.

# Accessibility outcome (AC-37, hard gate)

Status: **recorded for the owner to accept. `apps/web` is not retired.** Nothing here is accepted until the owner says so.

Method: `node game/tools/web_accessibility.mjs` against the `web-debug` export served at http://localhost:8090 (Chrome, headless, SwiftShader). It writes screenshots and `results.json` to `build/a11y/` (not committed). Rule used throughout: a property that exists in the Godot API but cannot be observed in the export is recorded as unsupported.

## Results

| Check | Target | Result | Evidence |
| --- | --- | --- | --- |
| Keyboard only: first-run settings, title, walking the village, opening a building card, starting level 1 | Web, Chrome | Pass | Tab reaches every button; arrow keys move the avatar; Enter opens the nearest building; Enter on Play starts the level. |
| Keyboard only: ported level (level 1, Quick Tap) to Progress with 2 stars | Web, Chrome | Pass | Tab to the answer, Enter, Tab to Check, Enter, Tab to Next or Finish. |
| Keyboard only: board level (level 6) to Progress with 2 stars | Web, Chrome | Pass, with a limit | Tab focuses the board; arrows move the cursor; Enter selects; an arrow swaps. The level was opened with the debug hook, because levels 2 to 5 (Match the Pair and Sort) were not played by this script. |
| Keyboard only, Linux build | Linux | Not run | The Linux export runs headless only on this machine (no display session). The input code is the same as on web. Unverified, not claimed. |
| Screen reader or accessibility tree | Web, Chrome | **Unsupported** | Chrome's accessibility tree for the page has 5 nodes: the page, the canvas and the "Your browser does not support the canvas tag" fallback text. No button, heading, label or live region is exposed. A screen reader user cannot play. The Godot 4.8 accessibility properties exist in the API, but nothing reaches the browser tree in this export. No real screen reader (NVDA, Orca, VoiceOver, TalkBack) was available to test. |
| Text size `large` at 1280x720 | Web | Pass | No clipped or overlapping text on hub, level intro, Quick Tap and board screens (`large-1280x720-*.png`). |
| Text size `large` at 360x800 | Web | **Fail (legibility)** | No text is clipped, but the whole 1280x720 canvas is scaled to the window width (scale 0.28), so `large` text is about 8 px high. It does not meet a readable size on a phone-size portrait window. The sync badge that overlapped the answers was fixed (debug-log D-3). Making text follow dp on small windows needs a layout change and is the owner's decision. |
| Reduced motion, Chrome `prefers-reduced-motion: reduce` | Web | Pass | The setting follows the media query. A board swap leaves the input gate closed for 0 ms with it on, about 1.5 s with it off. |
| Reduced motion setting | Linux | Pass by unit test only | `MotionPrefs` tests; not observed in a display session. |
| Colour is not the only cue | Web | Pass by design | Tokens differ by shape and colour (see the legend in `large-*-faith-village-6-play.png`). |
| Touch target size 48 dp | Web | Not measured on a device | `Units.dp(48)` is used for tiles and buttons; AC-31 covers the arithmetic. |

## Unsupported interactions

1. Screen readers on web: no accessible names or roles for any control. Needs either a DOM overlay or Godot accessibility that reaches the browser. Not built.
2. Small portrait windows: text is too small even at `large` (see above).
3. Level unlocks by keyboard for levels 6 to 10 require playing levels 2 to 5 (Match the Pair, Sort) by keyboard; those two views were not driven by the script.
4. Linux and Android keyboard or screen reader behaviour: not tested.

## For the owner

React `apps/web` has DOM semantics and passes axe checks. The Godot web build does not offer a screen reader path today. The decision to retire `apps/web` depends on accepting items 1 and 2 above, or on funding the work to close them.

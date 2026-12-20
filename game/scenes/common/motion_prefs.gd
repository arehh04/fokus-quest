class_name MotionPrefs
extends RefCounted
## Reduced-motion switch and the one table of animation durations (architecture 6.4). With `reduced` on every duration is 0,
## so a timeline runs to its end at once and leaves the same logical state as the animated run.

static var reduced: bool = false
## Test hook: multiplies every duration (1.0 in the game).
static var time_scale: float = 1.0

## Seconds per step type. Steps that are not listed take DEFAULT.
const DURATIONS: Dictionary = {
	"swap": 0.18, "reject": 0.22, "clear": 0.2, "special_fire": 0.25, "unlock": 0.2, "special_spawn": 0.15,
	"fall": 0.2, "spawn": 0.25, "reshuffle": 0.3, "retheme": 0.2, "answer": 0.0, "score": 0.0, "clue": 0.15,
}
const DEFAULT: float = 0.15


static func duration(step_type: String) -> float:
	if reduced:
		return 0.0
	return float(DURATIONS.get(step_type, DEFAULT)) * time_scale


## Planned length of a whole timeline in seconds.
static func planned(steps: Array) -> float:
	var total: float = 0.0
	for s in steps:
		total += duration(String(s["t"]))
	return total


## `setting` is Settings.reduced_motion (null follows the device); `device_prefers` comes from WebBridge on web, false elsewhere.
static func refresh(setting: Variant, device_prefers: bool) -> void:
	reduced = device_prefers if setting == null else setting == true

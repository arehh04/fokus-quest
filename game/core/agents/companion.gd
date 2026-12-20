class_name Companion
extends RefCounted
## Port of chooseLine (companion.ts). Deterministic: the same input, catalog and seed give the same line. Never throws.
## input: {event, facts{adaptation?}, locale}. A line is {key, base, text, source, mood}.

const EVENTS: Array = [
	"level_intro", "correct", "try_again", "streak", "adapted",
	"break_offer", "resume", "review_start", "level_complete", "world_reveal",
]
const ADAPTATION_KINDS: Array = ["simplify-choices", "offer-hint", "switch-activity", "offer-break", "gentle-nudge"]
const MOODS: Array = ["cheer", "calm", "proud", "gentle"]
const FALLBACK := {"key": "fallback.1", "text": "You are doing well. Take your time.", "mood": "calm"}


static func _pick(lines: Variant, seed_value: int) -> Variant:
	if typeof(lines) != TYPE_ARRAY or lines.is_empty():
		return null
	return lines[absi(seed_value) % lines.size()]


static func choose_line(input: Dictionary, catalog: Dictionary, seed_value: int = 0) -> Dictionary:
	var chosen: Variant = null
	var lines: Dictionary = catalog.get("lines", {}) if typeof(catalog.get("lines")) == TYPE_DICTIONARY else {}
	var adapted: Dictionary = catalog.get("adapted", {}) if typeof(catalog.get("adapted")) == TYPE_DICTIONARY else {}
	if input["event"] == "adapted":
		var facts: Dictionary = input.get("facts", {})
		var kind: Variant = facts.get("adaptation")
		if kind != null:
			chosen = _pick(adapted.get(kind), seed_value)
		if chosen == null:
			chosen = _pick(lines.get("adapted"), seed_value)
	else:
		chosen = _pick(lines.get(input["event"]), seed_value)
	var line: Dictionary = chosen if typeof(chosen) == TYPE_DICTIONARY else FALLBACK
	var mood: String = line["mood"] if MOODS.has(line.get("mood", "")) else "calm"
	return {"key": line["key"], "base": line["text"], "text": line["text"], "source": "catalog", "mood": mood}

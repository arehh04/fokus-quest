class_name LevelActions
extends RefCounted
## Typed constructors for LevelMachine actions. Time is always passed in (milliseconds), never read in core.
## An action is a Dictionary with a "type" key, the same shapes as the TypeScript LevelAction.


static func next_discover(now: int) -> Dictionary:
	return {"type": "NEXT_DISCOVER", "now": now}


static func start_play(now: int) -> Dictionary:
	return {"type": "START_PLAY", "now": now}


static func answer(item_id: String, correct: bool, at_ms: int) -> Dictionary:
	return {"type": "ANSWER", "itemId": item_id, "correct": correct, "at": at_ms}


static func idle_tick(now: int) -> Dictionary:
	return {"type": "IDLE_TICK", "now": now}


static func touch(now: int) -> Dictionary:
	return {"type": "TOUCH", "now": now}


static func finish_activity() -> Dictionary:
	return {"type": "FINISH_ACTIVITY"}


static func start_review_or_progress(now: int) -> Dictionary:
	return {"type": "START_REVIEW_OR_PROGRESS", "now": now}


## plan is untrusted (an AI plan). input is the Director input it should be checked against; empty means the current one.
static func plan_arrived(plan: Variant, input: Dictionary = {}) -> Dictionary:
	var a: Dictionary = {"type": "PLAN_ARRIVED", "plan": plan}
	if not input.is_empty():
		a["input"] = input
	return a


static func open_break(now: int) -> Dictionary:
	return {"type": "OPEN_BREAK", "now": now}


static func keep_playing(now: int) -> Dictionary:
	return {"type": "KEEP_PLAYING", "now": now}


static func keep_resting() -> Dictionary:
	return {"type": "KEEP_RESTING"}


static func resume(now: int) -> Dictionary:
	return {"type": "RESUME", "now": now}

class_name FocusAgent
extends RefCounted
## Port of focusAgent.ts. Looks only at observable play signals (response time, consecutive incorrect answers, inactivity).
## It never labels a child, every adaptation is gentle, and nothing is taken away.
## signals: {responseTimesMs, consecutiveIncorrect, msSinceLastInteraction, currentActivity}
## state: {appliedKinds, adaptationsThisLevel, sessionAdaptations, consecutiveStrugglingLevels, levelId}
## constraints: {maxOptions, hintsEnabled, breakOffered, maxItemsNextRound?, nextActivityType?}

const SIMPLIFY_AFTER_INCORRECT: int = 2
const SWITCH_AFTER_INCORRECT: int = 3
const SLOW_RESPONSE_MS: int = 12000
const SLOW_WINDOW: int = 3
const NUDGE_IDLE_MS: int = 20000
const BREAK_IDLE_MS: int = 45000
const MAX_ADAPTATIONS_PER_LEVEL: int = 4
const STRUGGLING_ITEM_CAP: int = 4


static func _adaptation(kind: String, reason: String, switch_to: String = "") -> Dictionary:
	var a: Dictionary = {"kind": kind, "reason": reason}
	if switch_to != "":
		a["switchTo"] = switch_to
	return a


static func evaluate(s: Dictionary) -> Array:
	var out: Array = []
	var wrong: int = int(s["consecutiveIncorrect"])
	var activity: String = s["currentActivity"]
	if wrong >= SIMPLIFY_AFTER_INCORRECT:
		out.append(_adaptation("simplify-choices", "%d answers in a row needed another try, so there are fewer choices now." % wrong))
		out.append(_adaptation("offer-hint", "%d answers in a row needed another try, so hints are available." % wrong))
	if wrong >= SWITCH_AFTER_INCORRECT:
		var to: String = "quick-tap" if (activity == "match-pair" or activity == "match-board") else "match-pair"
		out.append(_adaptation("switch-activity", "%d answers in a row needed another try, so the review will use a different activity." % wrong, to))
		out.append(_adaptation("offer-break", "A short break is available if you would like one."))

	var times: Array = s["responseTimesMs"]
	var recent: Array = times.slice(maxi(0, times.size() - SLOW_WINDOW))
	# A board needs time to read and plan, so slow answers say nothing about understanding there.
	if activity != "match-board" and recent.size() >= SLOW_WINDOW:
		var total: float = 0.0
		for t in recent:
			total += float(t)
		if total / float(recent.size()) >= SLOW_RESPONSE_MS:
			out.append(_adaptation("offer-hint", "The last few answers took a little longer, so hints are available."))

	var idle: int = int(s["msSinceLastInteraction"])
	if idle >= BREAK_IDLE_MS:
		out.append(_adaptation("offer-break", "There has been a pause, so a break is available."))
	elif idle >= NUDGE_IDLE_MS:
		out.append(_adaptation("gentle-nudge", "There has been a pause, so here is a gentle reminder that there is no rush."))

	# Keep the first adaptation of each kind.
	var seen: Dictionary = {}
	var unique: Array = []
	for a in out:
		if not seen.has(a["kind"]):
			seen[a["kind"]] = true
			unique.append(a)
	return unique


static func initial_state() -> Dictionary:
	return {"appliedKinds": [], "adaptationsThisLevel": 0, "sessionAdaptations": 0, "consecutiveStrugglingLevels": 0, "levelId": null}


static func carry_over_constraints(state: Dictionary) -> Dictionary:
	return {"maxOptions": 2 if int(state["consecutiveStrugglingLevels"]) >= 1 else 3, "hintsEnabled": false, "breakOffered": false}


static func constraints_from_state(state: Dictionary) -> Dictionary:
	var carry: Dictionary = carry_over_constraints(state)
	var applied: Array = state["appliedKinds"]
	return {
		"maxOptions": 2 if applied.has("simplify-choices") else carry["maxOptions"],
		"hintsEnabled": applied.has("offer-hint"),
		"breakOffered": applied.has("offer-break"),
	}


## Begins a level: per-level fields reset, session fields stay.
static func start_level(state: Dictionary, level_id: String) -> Dictionary:
	var struggling: int = 0
	if state["levelId"] != null and state["appliedKinds"].has("simplify-choices"):
		struggling = int(state["consecutiveStrugglingLevels"]) + 1
	return {
		"appliedKinds": [], "adaptationsThisLevel": 0, "sessionAdaptations": int(state["sessionAdaptations"]),
		"consecutiveStrugglingLevels": struggling, "levelId": level_id,
	}


## Pure decision step. Returns {adaptations, constraints, nextState}. New adaptations are de-duplicated against the
## current level and capped per level. Constraints take effect at the next round boundary.
static func decide(signals: Dictionary, state: Dictionary) -> Dictionary:
	var raw: Array = evaluate(signals)
	var room: int = maxi(0, MAX_ADAPTATIONS_PER_LEVEL - int(state["adaptationsThisLevel"]))
	var adaptations: Array = []
	for a in raw:
		if not state["appliedKinds"].has(a["kind"]) and adaptations.size() < room:
			adaptations.append(a)
	var kinds: Array = state["appliedKinds"].duplicate()
	for a in adaptations:
		kinds.append(a["kind"])
	var next_state: Dictionary = state.duplicate(true)
	next_state["appliedKinds"] = kinds
	next_state["adaptationsThisLevel"] = int(state["adaptationsThisLevel"]) + adaptations.size()
	next_state["sessionAdaptations"] = int(state["sessionAdaptations"]) + adaptations.size()

	var constraints: Dictionary = constraints_from_state(next_state)
	for a in raw:
		if a["kind"] == "switch-activity" and a.has("switchTo"):
			if kinds.has("switch-activity"):
				constraints["nextActivityType"] = a["switchTo"]
			break
	if int(signals["consecutiveIncorrect"]) >= SWITCH_AFTER_INCORRECT:
		constraints["maxItemsNextRound"] = STRUGGLING_ITEM_CAP
	return {"adaptations": adaptations, "constraints": constraints, "nextState": next_state}

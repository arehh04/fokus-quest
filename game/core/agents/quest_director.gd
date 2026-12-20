class_name QuestDirector
extends RefCounted
## Port of questDirector.ts. plan_deterministic always returns a plan that validate_plan accepts; validate_plan is the single
## gate for AI plans and handles identifiers and enum values only.
## plan: {activityType, itemIds, optionCount, reasonKey, source}
## input: {levelId, stage, items[{itemId, firstTryRate, attempts, lastCorrect}], constraints, allowedActivities, minItems,
##         maxItems, defaultActivity}

const REASONS: Array = ["revisit_missed", "mix_strong_and_new", "gentle_review", "all_items", "switch_for_variety"]
const ACTIVITY_TYPES: Array = ["quick-tap", "match-pair", "sort", "match-board"]
## Items below this first-try rate (with at least one attempt) count as weak in Play.
const WEAK_RATE: float = 0.6
const CANDIDATE_KEYS: Array = ["activityType", "itemIds", "optionCount", "reasonKey", "source"]


## Item count bounds {lo, hi} for a round. Never more items than exist.
static func count_bounds(input: Dictionary) -> Dictionary:
	var available: int = input["items"].size()
	var lo: int = mini(maxi(0, int(input["minItems"])), available)
	var hi: int = maxi(lo, mini(int(input["maxItems"]), available))
	var cap: Variant = input["constraints"].get("maxItemsNextRound")
	if cap != null:
		hi = maxi(lo, mini(hi, int(cap)))
	return {"lo": lo, "hi": hi}


static func _option_count(c: Dictionary) -> int:
	return 2 if int(c["maxOptions"]) <= 2 else 3


## Sort key for byRateThenHash: first-try rate, then the stable hash of the id.
static func _rate_hash_key(i: Dictionary) -> Array:
	return [float(i["firstTryRate"]), StableHash.of(i["itemId"])]


static func _hash_key(i: Dictionary) -> int:
	return StableHash.of(i["itemId"])


static func plan_deterministic(input: Dictionary) -> Dictionary:
	var pool: Array = input["items"]
	var preferred: Array
	var reason: String
	if input["stage"] == "review":
		var missed: Array = []
		for i in pool:
			if not i["lastCorrect"] or float(i["firstTryRate"]) < 1.0:
				missed.append(i)
		if missed.is_empty():
			preferred = StableSort.sort_by(pool, _rate_hash_key)
			reason = "gentle_review"
		else:
			preferred = StableSort.sort_by(missed, _rate_hash_key)
			reason = "revisit_missed"
	else:
		var weak: Array = []
		for i in pool:
			if int(i["attempts"]) > 0 and float(i["firstTryRate"]) < WEAK_RATE:
				weak.append(i)
		weak = StableSort.sort_by(weak, _rate_hash_key)
		var weak_ids: Dictionary = {}
		for i in weak:
			weak_ids[i["itemId"]] = true
		var other: Array = []
		for i in pool:
			if not weak_ids.has(i["itemId"]):
				other.append(i)
		other = StableSort.sort_by(other, _hash_key)
		preferred = weak + other
		reason = "mix_strong_and_new" if not weak.is_empty() else "all_items"

	# Pad with the remaining items (lowest first-try rate first) so the round meets the minimum.
	var chosen: Dictionary = {}
	for i in preferred:
		chosen[i["itemId"]] = true
	var rest: Array = []
	for i in pool:
		if not chosen.has(i["itemId"]):
			rest.append(i)
	var ordered: Array = preferred + StableSort.sort_by(rest, _rate_hash_key)

	var b: Dictionary = count_bounds(input)
	var count: int = mini(int(b["hi"]), maxi(int(b["lo"]), preferred.size()))

	var allowed: Array = input["allowedActivities"]
	var wanted: Variant = input["constraints"].get("nextActivityType")
	var activity: String
	if wanted != null and allowed.has(wanted):
		activity = wanted
		if input["stage"] == "play" and wanted != input["defaultActivity"]:
			reason = "switch_for_variety"
	elif allowed.has(input["defaultActivity"]):
		activity = input["defaultActivity"]
	else:
		activity = allowed[0] if not allowed.is_empty() else input["defaultActivity"]

	var ids: Array = []
	for n in count:
		ids.append(ordered[n]["itemId"])
	return {
		"activityType": activity, "itemIds": ids, "optionCount": _option_count(input["constraints"]),
		"reasonKey": reason, "source": "deterministic",
	}


## Strict shape check for an AI plan: unknown fields are rejected, `source` is ignored and replaced.
static func _is_candidate(c: Variant) -> bool:
	if typeof(c) != TYPE_DICTIONARY:
		return false
	for k in c:
		if not CANDIDATE_KEYS.has(k):
			return false
	if not (ACTIVITY_TYPES.has(c.get("activityType")) and REASONS.has(c.get("reasonKey"))):
		return false
	if typeof(c.get("itemIds")) != TYPE_ARRAY:
		return false
	for id in c["itemIds"]:
		if typeof(id) != TYPE_STRING or String(id).is_empty():
			return false
	if not (JsonUtil.is_int(c.get("optionCount")) and (c["optionCount"] == 2 or c["optionCount"] == 3)):
		return false
	if c.has("source") and typeof(c["source"]) != TYPE_STRING:
		return false
	return true


## Returns the plan with source "llm", or an empty dictionary when the candidate breaks any rule.
static func validate_plan(candidate: Variant, input: Dictionary) -> Dictionary:
	if not _is_candidate(candidate):
		return {}
	var ids: Array = candidate["itemIds"]
	if ids.is_empty():
		return {}
	var seen: Dictionary = {}
	for id in ids:
		if seen.has(id):
			return {}
		seen[id] = true
	var known: Dictionary = {}
	for i in input["items"]:
		known[i["itemId"]] = true
	for id in ids:
		if not known.has(id):
			return {}
	var b: Dictionary = count_bounds(input)
	if ids.size() < int(b["lo"]) or ids.size() > int(b["hi"]):
		return {}
	if not input["allowedActivities"].has(candidate["activityType"]):
		return {}
	if int(input["constraints"]["maxOptions"]) <= 2 and candidate["optionCount"] != 2:
		return {}
	return {
		"activityType": candidate["activityType"], "itemIds": ids.duplicate(), "optionCount": candidate["optionCount"],
		"reasonKey": candidate["reasonKey"], "source": "llm",
	}


## stats: {itemId: {firstTryRate, attempts, lastCorrect}}. Items without stats get zero stats.
static func director_input_for(pack: ContentPack, level_id: String, stage: String, stats: Dictionary, constraints: Dictionary, policy: String) -> Dictionary:
	var level: Dictionary = pack.level_by_id(level_id)
	var items: Array = []
	for c in ContentPolicy.allowed_items(pack, level_id, policy, "play"):
		var s: Dictionary = stats.get(c["id"], {})
		items.append({
			"itemId": c["id"],
			"firstTryRate": s.get("firstTryRate", 0),
			"attempts": s.get("attempts", 0),
			"lastCorrect": s.get("lastCorrect", false),
		})
	var play_count: int = level["playConceptIds"].size() if not level.is_empty() else 1
	return {
		"levelId": level_id, "stage": stage, "items": items, "constraints": constraints,
		"allowedActivities": ContentPolicy.allowed_activities(pack, level_id),
		"minItems": int(level.get("minItems", 1)),
		"maxItems": int(level.get("maxItems", maxi(1, play_count))),
		"defaultActivity": level.get("playType", "quick-tap"),
	}

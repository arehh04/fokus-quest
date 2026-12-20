class_name ContentPolicy
extends RefCounted
## Port of the selection functions in contentAgent.ts. It only selects cards from the content pack and never writes text.
## policy: "demo" (pending-review cards allowed, shown with a label) or "reviewed_only".

const IMPLEMENTED_ACTIVITIES: Array = ["quick-tap", "match-pair", "sort", "match-board"]


static func _permitted(concept: Dictionary, policy: String) -> bool:
	var status: String = concept.get("reviewStatus", "")
	if policy == "demo":
		return status == "pending-review" or status == "reviewed"
	return status == "reviewed"


## stage: "discover", "play" or "review". Unknown level or id gives no item, never an error.
static func allowed_items(pack: ContentPack, level_id: String, policy: String, stage: String = "play") -> Array:
	var level: Dictionary = pack.level_by_id(level_id)
	if level.is_empty():
		return []
	var ids: Array = level["discoverConceptIds"] if stage == "discover" else level["playConceptIds"]
	var out: Array = []
	for id in ids:
		var c: Dictionary = pack.concept_by_id(id)
		if not c.is_empty() and _permitted(c, policy):
			out.append(c)
	return out


## Activity types permitted for the level. The level's own type comes first, then the rest in a fixed order.
static func allowed_activities(pack: ContentPack, level_id: String) -> Array:
	var level: Dictionary = pack.level_by_id(level_id)
	if level.is_empty():
		return []
	var known: Array = []
	var all_known: bool = true
	for id in level["playConceptIds"]:
		var c: Dictionary = pack.concept_by_id(id)
		if c.is_empty():
			all_known = false
		else:
			known.append(c)
	var has_meanings: bool = all_known
	var sortable: bool = all_known and level.has("groups") and not level["groups"].is_empty()
	for c in known:
		if String(c.get("meaning", "")).strip_edges().is_empty():
			has_meanings = false
		if not c.has("group"):
			sortable = false
	var own: String = level["playType"]
	var out: Array = [own]
	for t in IMPLEMENTED_ACTIVITIES:
		if t == own:
			continue
		if t == "match-board":
			continue
		if t == "sort":
			if sortable:
				out.append(t)
		elif has_meanings:
			out.append(t)
	return out


## Target plus distractors in a stable order that does not change between renders.
static func ordered_options(target: Dictionary, pool: Array, option_count: int) -> Array:
	var others: Array = []
	for c in pool:
		if c["id"] != target["id"]:
			others.append(c)
	others = StableSort.sort_by(others, func(c: Dictionary) -> int: return StableHash.of(String(target["id"]) + String(c["id"])))
	var picked: Array = [target]
	for i in range(mini(maxi(1, option_count - 1), others.size())):
		picked.append(others[i])
	return StableSort.sort_by(picked, func(c: Dictionary) -> int: return StableHash.of(String(c["id"]) + String(target["id"])))

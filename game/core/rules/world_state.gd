class_name WorldState
extends RefCounted
## Port of worldState.ts. Always given the level list to use (ALL_LEVELS from the content pack).


static func levels_for_world(world_id: String, levels: Array) -> Array:
	var in_world: Array = []
	for l in levels:
		if l["worldId"] == world_id:
			in_world.append(l)
	return StableSort.sort_by(in_world, func(l: Dictionary) -> int: return int(l["order"]))


## Returns {state, levels, done, stars}. state: locked, coming-soon, available, in-progress, completed.
static func world_info(world: Dictionary, p: Dictionary, levels: Array) -> Dictionary:
	var display: String = Progress.world_display(world, p)
	var in_world: Array = levels_for_world(world["id"], levels)
	var done: int = 0
	var stars: int = 0
	for l in in_world:
		if p["completed"].has(l["id"]):
			done += 1
		stars += int(p["stars"].get(l["id"], 0))
	var state: String
	if display == "clouded":
		state = "locked"
	elif display == "preview" or in_world.is_empty():
		state = "coming-soon"
	elif done == in_world.size():
		state = "completed"
	else:
		state = "in-progress" if done > 0 else "available"
	return {"state": state, "levels": in_world, "done": done, "stars": stars}


## First unlocked, unfinished level of a playable world of the journey, or null.
static func next_quest(p: Dictionary, journey: String, levels: Array, worlds: Array) -> Variant:
	for w in worlds:
		if w["journey"] != journey or Progress.world_display(w, p) != "playable":
			continue
		for l in levels_for_world(w["id"], levels):
			if not p["completed"].has(l["id"]) and Progress.is_level_unlocked(p, l, levels):
				return l
	return null


## journey "" means all journeys. Returns {done, total, stars, maxStars}.
static func journey_totals(p: Dictionary, journey: String, levels: Array, worlds: Array) -> Dictionary:
	var world_ids: Dictionary = {}
	for w in worlds:
		if journey == "" or w["journey"] == journey:
			world_ids[w["id"]] = true
	var total: int = 0
	var done: int = 0
	var stars: int = 0
	for l in levels:
		if not world_ids.has(l["worldId"]):
			continue
		total += 1
		if p["completed"].has(l["id"]):
			done += 1
		stars += int(p["stars"].get(l["id"], 0))
	return {"done": done, "total": total, "stars": stars, "maxStars": total * 3}

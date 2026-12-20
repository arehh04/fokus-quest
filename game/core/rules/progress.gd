class_name Progress
extends RefCounted
## Port of progress.ts helpers. Progress is a Dictionary with the same keys as the TypeScript type:
## {version, xp, stars, completed, revealed, pendingReveal, settings{reducedMotion, sound, avatar}}.


static func default_progress() -> Dictionary:
	return {
		"version": 1, "xp": 0, "stars": {}, "completed": [], "revealed": [], "pendingReveal": null,
		"settings": {"reducedMotion": null, "sound": false, "avatar": 0},
	}


## Same checks as loadProgress, plus the limits of architecture 10 (200 strings of at most 64 chars). Anything bad falls
## back to the default for that field; a wrong version gives a fresh start. Returns {ok: bool, progress: Dictionary}.
static func sanitize(raw: Variant) -> Dictionary:
	var base: Dictionary = default_progress()
	if typeof(raw) != TYPE_DICTIONARY or raw.get("version") != 1:
		return {"ok": false, "progress": base}
	var d: Dictionary = raw
	var stars: Dictionary = {}
	if typeof(d.get("stars")) == TYPE_DICTIONARY:
		for k in d["stars"]:
			var v: Variant = d["stars"][k]
			if typeof(k) == TYPE_STRING and String(k).length() <= 64 and JsonUtil.is_int(v) and v >= 0 and v <= 3:
				stars[k] = v
	var s: Dictionary = d["settings"] if typeof(d.get("settings")) == TYPE_DICTIONARY else {}
	var avatar: Variant = s.get("avatar")
	var out: Dictionary = {
		"version": 1,
		"xp": d["xp"] if JsonUtil.is_int(d.get("xp")) and d["xp"] >= 0 else 0,
		"stars": stars,
		"completed": _strings(d.get("completed")),
		"revealed": _strings(d.get("revealed")),
		"pendingReveal": d["pendingReveal"] if typeof(d.get("pendingReveal")) == TYPE_STRING else null,
		"settings": {
			"reducedMotion": s["reducedMotion"] if typeof(s.get("reducedMotion")) == TYPE_BOOL else null,
			"sound": s.get("sound") == true,
			"avatar": avatar if JsonUtil.is_int(avatar) and avatar >= 0 and avatar < 4 else 0,
		},
	}
	return {"ok": true, "progress": out}


static func _strings(v: Variant) -> Array:
	var out: Array = []
	if typeof(v) != TYPE_ARRAY:
		return out
	for x in v:
		if typeof(x) == TYPE_STRING and String(x).length() <= 64 and out.size() < 200:
			out.append(x)
	return out


static func is_level_unlocked(p: Dictionary, level: Dictionary, levels: Array) -> bool:
	if int(level["order"]) == 1:
		return true
	for l in levels:
		if l["worldId"] == level["worldId"] and int(l["order"]) == int(level["order"]) - 1:
			return p["completed"].has(l["id"])
	return false


## Returns "playable", "preview" or "clouded".
static func world_display(world: Dictionary, p: Dictionary) -> String:
	if world["initial"] == "playable":
		return "playable"
	if p["pendingReveal"] == world["id"]:
		return "clouded"
	if world["initial"] == "preview" or p["revealed"].has(world["id"]):
		return "preview"
	return "clouded"


static func level_stars(p: Dictionary, level_id: String) -> int:
	return int(p["stars"].get(level_id, 0))

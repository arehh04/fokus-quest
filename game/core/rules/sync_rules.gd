class_name SyncRules
extends RefCounted
## Port of the pure parts of sync.ts: backoff, status, snapshot merge, plus the response checks of architecture 10.

const MAX_BATCH: int = 200
const MAX_QUEUE: int = 5000
const BACKOFF_MIN_MS: int = 2000
const BACKOFF_MAX_MS: int = 5 * 60000

const STATUS_TEXT := {
	"saved_local": "Saved on this device",
	"pending": "Sync pending",
	"saved_server": "Progress saved to server",
	"rejected": "Some progress could not be synced",
}


## Delay before retry number `failures` (1 for the first failure). Doubles from 2 s and stops at 5 min.
static func backoff_delay_ms(failures: int) -> int:
	var n: int = maxi(1, failures)
	return mini(BACKOFF_MAX_MS, BACKOFF_MIN_MS * (1 << mini(n - 1, 20)))


## snapshot: {queued, rejected, syncing, lastSyncOk (bool or null)}. Returns a status key.
static func sync_status(s: Dictionary) -> String:
	if int(s["rejected"]) > 0:
		return "rejected"
	if s["syncing"]:
		return "pending"
	if int(s["queued"]) == 0 and s["lastSyncOk"] == true:
		return "saved_server"
	return "saved_local"


## True for a 4xx answer that resending cannot fix (not 404, 408 or 429).
static func is_permanent_status(status: int) -> bool:
	return status >= 400 and status < 500 and status != 404 and status != 408 and status != 429


## Folds the server snapshot into local progress. It only adds: XP and stars take the larger value, completed and
## revealed are unioned, and only levels in `levels` are kept. Returns a new progress dictionary.
static func merge_snapshot(local: Dictionary, snap: Dictionary, levels: Array, worlds: Array) -> Dictionary:
	var level_ids: Dictionary = {}
	for l in levels:
		level_ids[l["id"]] = true
	var stars: Dictionary = local["stars"].duplicate()
	var completed: Dictionary = {}
	for id in local["completed"]:
		completed[id] = true
	for l in snap.get("levels", []):
		var id: String = l["levelId"]
		if not level_ids.has(id):
			continue
		if int(l["bestStars"]) > int(stars.get(id, 0)):
			stars[id] = mini(3, int(l["bestStars"]))
		if int(l["completions"]) > 0:
			completed[id] = true

	var revealed: Array = local["revealed"].duplicate()
	for w in worlds:
		if w["initial"] != "clouded" or revealed.has(w["id"]):
			continue
		for s in snap.get("worlds", []):
			if s["worldId"] == w["id"] and s["state"] != "hidden":
				revealed.append(w["id"])
				break

	var ordered: Array = []
	for l in levels:
		if completed.has(l["id"]):
			ordered.append(l["id"])
	var out: Dictionary = local.duplicate(true)
	out["xp"] = maxi(int(local["xp"]), int(snap.get("xpTotal", 0)))
	out["stars"] = stars
	out["completed"] = ordered
	out["revealed"] = revealed
	return out


## Shape check for POST /sync (architecture 10). Returns true when the body can be trusted.
static func is_valid_sync_response(body: Variant) -> bool:
	if typeof(body) != TYPE_DICTIONARY:
		return false
	if not JsonUtil.is_string_array(body.get("acknowledged")):
		return false
	if typeof(body.get("rejected")) != TYPE_ARRAY:
		return false
	for r in body["rejected"]:
		if typeof(r) != TYPE_DICTIONARY or typeof(r.get("eventId")) != TYPE_STRING or typeof(r.get("code")) != TYPE_STRING:
			return false
	var p: Variant = body.get("progress")
	if typeof(p) != TYPE_DICTIONARY or typeof(p.get("playerId")) != TYPE_STRING:
		return false
	if not JsonUtil.is_int(p.get("asOfSeq")) or not JsonUtil.is_int(p.get("xpTotal")) or p["xpTotal"] < 0:
		return false
	if p.has("levels"):
		if typeof(p["levels"]) != TYPE_ARRAY:
			return false
		for l in p["levels"]:
			if typeof(l) != TYPE_DICTIONARY or typeof(l.get("levelId")) != TYPE_STRING or not JsonUtil.is_int(l.get("bestStars")) or not JsonUtil.is_int(l.get("completions")):
				return false
	if p.has("worlds"):
		if typeof(p["worlds"]) != TYPE_ARRAY:
			return false
		for w in p["worlds"]:
			if typeof(w) != TYPE_DICTIONARY or typeof(w.get("worldId")) != TYPE_STRING or typeof(w.get("state")) != TYPE_STRING:
				return false
	return true

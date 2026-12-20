class_name SaveStore
extends Node
## Atomic JSON files in a directory (user:// by default): save.json (progress snapshot, settings, player id, local data)
## and queue.json (the event queue), plus a .bak copy of the last good save. A bad save never costs the queue.

const SAVE_FILE := "save.json"
const QUEUE_FILE := "queue.json"
const EVENT_TYPES: Array = [
	"session_started", "session_ended", "attempt_started", "answer", "adaptation",
	"break_started", "break_ended", "attempt_completed", "reveal_seen", "settings_changed",
]

var dir: String = "user://"


func _path(name: String) -> String:
	return dir.path_join(name)


func persistent() -> bool:
	return OS.is_userfs_persistent()


## Strict check of a decoded save (architecture 10). A failing save is replaced by the .bak, then by a fresh start.
static func is_valid_save(d: Variant) -> bool:
	if typeof(d) != TYPE_DICTIONARY or d.get("version") != 1:
		return false
	if not JsonUtil.is_int(d.get("xp")) or d["xp"] < 0:
		return false
	if typeof(d.get("stars")) != TYPE_DICTIONARY:
		return false
	for k in d["stars"]:
		var v: Variant = d["stars"][k]
		if not JsonUtil.is_int(v) or v < 0 or v > 3 or String(k).length() > 64:
			return false
	for key in ["completed", "revealed"]:
		if not JsonUtil.is_string_array(d.get(key)) or d[key].size() > 200:
			return false
		for s in d[key]:
			if String(s).length() > 64:
				return false
	var pr: Variant = d.get("pendingReveal")
	if pr != null and typeof(pr) != TYPE_STRING:
		return false
	var s: Variant = d.get("settings")
	if typeof(s) != TYPE_DICTIONARY:
		return false
	if not JsonUtil.is_int(s.get("avatar")) or s["avatar"] < 0 or s["avatar"] > 3:
		return false
	if s.get("reducedMotion") != null and typeof(s["reducedMotion"]) != TYPE_BOOL:
		return false
	if typeof(s.get("sound")) != TYPE_BOOL:
		return false
	var local: Variant = d.get("local")
	if local != null:
		if typeof(local) != TYPE_DICTIONARY:
			return false
		if local.has("textSize") and not Settings.TEXT_SIZES.has(local["textSize"]):
			return false
	if d.has("playerId") and not Uuid.is_valid(d["playerId"]):
		return false
	return true


## Fresh save: default progress plus empty local data.
static func fresh() -> Dictionary:
	var d: Dictionary = Progress.default_progress()
	d["local"] = {"textSize": "normal", "seq": 0, "rejected": []}
	return d


func _read(name: String) -> Variant:
	return JsonUtil.load_file(_path(name))


## Loads save.json, falls back to save.json.bak, then to a fresh save. Returns {data, source} with source one of
## "save", "backup", "fresh".
func load_save() -> Dictionary:
	var main: Variant = _read(SAVE_FILE)
	if is_valid_save(main):
		return {"data": main, "source": "save"}
	if FileAccess.file_exists(_path(SAVE_FILE)):
		push_warning("save.json is damaged, trying the backup")
	var bak: Variant = _read(SAVE_FILE + ".bak")
	if is_valid_save(bak):
		return {"data": bak, "source": "backup"}
	return {"data": fresh(), "source": "fresh"}


## Writes to a temporary file, keeps the previous file as .bak, then moves the new one into place.
func _write_atomic(name: String, text: String) -> bool:
	DirAccess.make_dir_recursive_absolute(dir)
	var tmp: String = _path(name + ".tmp")
	var f := FileAccess.open(tmp, FileAccess.WRITE)
	if f == null:
		push_warning("cannot write %s" % tmp)
		return false
	f.store_string(text)
	f.close()
	var target: String = _path(name)
	var d := DirAccess.open(dir)
	if d == null:
		return false
	if d.file_exists(name):
		if name == SAVE_FILE and is_valid_save(_read(SAVE_FILE)):
			d.copy(target, target + ".bak")
		d.remove(name)
	return d.rename(name + ".tmp", name) == OK


func save(data: Dictionary) -> bool:
	return _write_atomic(SAVE_FILE, JSON.stringify(data))


## Drops malformed events, keeps valid ones, and keeps the newest MAX_QUEUE when there are more.
static func clean_queue(raw: Variant) -> Array:
	var out: Array = []
	if typeof(raw) != TYPE_ARRAY:
		return out
	for e in raw:
		if typeof(e) == TYPE_DICTIONARY and Uuid.is_valid(e.get("eventId")) and JsonUtil.is_int(e.get("seq")) \
				and EVENT_TYPES.has(e.get("type")) and typeof(e.get("payload")) == TYPE_DICTIONARY:
			out.append(e)
		else:
			push_warning("queue entry dropped")
	if out.size() > SyncRules.MAX_QUEUE:
		push_warning("queue over the cap, keeping the newest events")
		out = out.slice(out.size() - SyncRules.MAX_QUEUE)
	return out


func load_queue() -> Array:
	return clean_queue(_read(QUEUE_FILE))


func save_queue(events: Array) -> bool:
	return _write_atomic(QUEUE_FILE, JSON.stringify(events))

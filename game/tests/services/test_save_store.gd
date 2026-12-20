extends GutTest
## SaveStore against a temporary directory: atomic writes, .bak recovery, queue cleaning.

var dir: String = ""
var store: SaveStore


func before_each() -> void:
	dir = "user://test_save_%d" % Time.get_ticks_usec()
	store = autofree(SaveStore.new())
	store.dir = dir


func after_each() -> void:
	var d := DirAccess.open(dir)
	if d != null:
		for f in d.get_files():
			d.remove(f)
		DirAccess.remove_absolute(dir)


func _write_raw(name: String, text: String) -> void:
	DirAccess.make_dir_recursive_absolute(dir)
	var f := FileAccess.open(dir.path_join(name), FileAccess.WRITE)
	f.store_string(text)
	f.close()


func _save_with_xp(xp: int) -> Dictionary:
	var d: Dictionary = SaveStore.fresh()
	d["xp"] = xp
	return d


func test_a_missing_save_starts_fresh() -> void:
	var r: Dictionary = store.load_save()
	assert_eq(r["source"], "fresh")
	assert_true(SaveStore.is_valid_save(r["data"]))


func test_round_trip_and_backup() -> void:
	assert_true(store.save(_save_with_xp(10)))
	assert_eq(store.load_save()["data"]["xp"], 10)
	assert_false(FileAccess.file_exists(dir.path_join("save.json.tmp")), "no temporary file is left")
	assert_true(store.save(_save_with_xp(20)))
	assert_eq(store.load_save()["data"]["xp"], 20)
	var bak: Variant = JsonUtil.load_file(dir.path_join("save.json.bak"))
	assert_eq(bak["xp"], 10, "the backup holds the previous good save")


func test_a_damaged_save_falls_back_to_the_backup_then_to_fresh() -> void:
	store.save(_save_with_xp(10))
	store.save(_save_with_xp(20))
	_write_raw("save.json", "{ not json")
	var r: Dictionary = store.load_save()
	assert_eq(r["source"], "backup")
	assert_eq(r["data"]["xp"], 10)
	_write_raw("save.json.bak", "[]")
	assert_eq(store.load_save()["source"], "fresh")


func test_a_damaged_save_is_not_copied_over_the_backup() -> void:
	store.save(_save_with_xp(10))
	store.save(_save_with_xp(20))
	_write_raw("save.json", "garbage")
	store.save(_save_with_xp(30))
	assert_eq(JsonUtil.load_file(dir.path_join("save.json.bak"))["xp"], 10)
	assert_eq(store.load_save()["data"]["xp"], 30)


func test_save_validation_rules() -> void:
	var ok: Dictionary = SaveStore.fresh()
	assert_true(SaveStore.is_valid_save(ok))
	var cases: Array = [
		func(d: Dictionary) -> void: d["version"] = 2,
		func(d: Dictionary) -> void: d["xp"] = -1,
		func(d: Dictionary) -> void: d["xp"] = 1.5,
		func(d: Dictionary) -> void: d["stars"] = {"a": 4},
		func(d: Dictionary) -> void: d["completed"] = ["x".repeat(65)],
		func(d: Dictionary) -> void: d["revealed"] = range(0, 201).map(func(i: int) -> String: return "w%d" % i),
		func(d: Dictionary) -> void: d["settings"]["avatar"] = 4,
		func(d: Dictionary) -> void: d["local"]["textSize"] = "huge",
		func(d: Dictionary) -> void: d["playerId"] = "nope",
	]
	for c in cases:
		var d: Dictionary = ok.duplicate(true)
		c.call(d)
		assert_false(SaveStore.is_valid_save(d))
	var big: Dictionary = ok.duplicate(true)
	big["local"]["textSize"] = "large"
	assert_true(SaveStore.is_valid_save(big))


func test_queue_round_trip_and_cleaning() -> void:
	var log: EventLog = autofree(EventLog.new())
	for i in 3:
		log.emit("break_ended", {})
	assert_true(store.save_queue(log.queue))
	assert_eq(store.load_queue().size(), 3)
	var mixed: Array = log.queue.duplicate(true)
	mixed.append({"eventId": "nope", "seq": 1, "type": "answer", "payload": {}})
	mixed.append({"eventId": Uuid.v4(), "seq": 1, "type": "unknown_type", "payload": {}})
	mixed.append("junk")
	_write_raw("queue.json", JSON.stringify(mixed))
	assert_eq(store.load_queue().size(), 3, "malformed entries are dropped, valid ones kept")


func test_queue_over_the_cap_keeps_the_newest() -> void:
	var events: Array = []
	for i in 5003:
		events.append({"eventId": Uuid.from_bytes(PackedByteArray([i & 255, (i >> 8) & 255, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])), "seq": i, "type": "break_ended", "payload": {}})
	var cleaned: Array = SaveStore.clean_queue(events)
	assert_eq(cleaned.size(), 5000)
	assert_eq(cleaned[0]["seq"], 3)


func test_a_bad_save_does_not_cost_the_queue() -> void:
	var log: EventLog = autofree(EventLog.new())
	log.emit("break_ended", {})
	store.save_queue(log.queue)
	_write_raw("save.json", "broken")
	assert_eq(store.load_save()["source"], "fresh")
	assert_eq(store.load_queue().size(), 1)

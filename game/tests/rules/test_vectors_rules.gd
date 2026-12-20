extends GutTest
## AC-1 and AC-39: the GDScript rules reproduce the golden vectors exported from packages/shared.


func _check(actual: Variant, expected: Variant, label: String) -> void:
	var d: String = Vectors.diff(actual, expected)
	assert_eq(d, "", label)


func test_hash_vectors() -> void:
	var rows: Array = Vectors.load_vectors("hash.json")
	assert_gt(rows.size(), 50)
	for r in rows:
		assert_eq(StableHash.of(r["text"]), r["hash"], "hash of '%s'" % r["text"])


func test_objective_vectors() -> void:
	var rows: Array = Vectors.load_vectors("objectives.json")
	assert_gt(rows.size(), 5)
	for r in rows:
		_check(Objectives.evaluate(r["input"]["rule"], r["input"]["evidence"]), r["expected"], r["name"])


func test_star_vectors() -> void:
	var v: Dictionary = Vectors.load_vectors("rewards.json")
	for r in v["stars"]:
		var i: Dictionary = r["input"]
		var got: int = Rewards.stars_for({"objectiveMet": i["objectiveMet"], "neededReview": i["neededReview"]}, {"noReviewStar": i["noReviewStar"]})
		assert_eq(got, r["expected"], r["name"])


func test_complete_level_vectors() -> void:
	var pack: ContentPack = Vectors.pack()
	var v: Dictionary = Vectors.load_vectors("rewards.json")
	assert_gt(v["completeLevel"].size(), 5)
	for r in v["completeLevel"]:
		var i: Dictionary = r["input"]
		var got: Dictionary = Rewards.complete_level(i["progress"], pack.level_by_id(i["levelId"]), i["result"], i["sessionLevelsDoneBefore"], pack.levels, pack.worlds)
		_check(got, r["expected"], r["name"])


func test_world_vectors() -> void:
	var pack: ContentPack = Vectors.pack()
	var rows: Array = Vectors.load_vectors("world.json")
	assert_gt(rows.size(), 4)
	for r in rows:
		var p: Dictionary = r["input"]["progress"]
		var e: Dictionary = r["expected"]
		var display: Dictionary = {}
		var info: Dictionary = {}
		for w in pack.worlds:
			display[w["id"]] = Progress.world_display(w, p)
			var wi: Dictionary = WorldState.world_info(w, p, pack.levels)
			var ids: Array = []
			for l in wi["levels"]:
				ids.append(l["id"])
			info[w["id"]] = {"state": wi["state"], "levelIds": ids, "done": wi["done"], "stars": wi["stars"]}
		_check(display, e["display"], r["name"] + " display")
		_check(info, e["info"], r["name"] + " info")
		var quest: Dictionary = {}
		for j in ["A", "B"]:
			var q: Variant = WorldState.next_quest(p, j, pack.levels, pack.worlds)
			quest[j] = q["id"] if q != null else null
		_check(quest, e["nextQuest"], r["name"] + " nextQuest")
		_check({
			"all": WorldState.journey_totals(p, "", pack.levels, pack.worlds),
			"A": WorldState.journey_totals(p, "A", pack.levels, pack.worlds),
			"B": WorldState.journey_totals(p, "B", pack.levels, pack.worlds),
		}, e["totals"], r["name"] + " totals")
		var unlocked: Dictionary = {}
		for l in pack.levels:
			unlocked[l["id"]] = Progress.is_level_unlocked(p, l, pack.levels)
		_check(unlocked, e["unlocked"], r["name"] + " unlocked")


func test_levels_one_to_six_done_gives_level_seven() -> void:
	var pack: ContentPack = Vectors.pack()
	var p: Dictionary = Progress.default_progress()
	for n in range(1, 7):
		p["completed"].append("faith-village-%d" % n)
	assert_eq(WorldState.next_quest(p, "A", pack.levels, pack.worlds)["id"], "faith-village-7")


func test_sync_vectors() -> void:
	var pack: ContentPack = Vectors.pack()
	var v: Dictionary = Vectors.load_vectors("sync.json")
	for r in v["backoff"]:
		assert_eq(SyncRules.backoff_delay_ms(r["input"]["failures"]), r["expected"], r["name"])
	for r in v["status"]:
		assert_eq(SyncRules.sync_status(r["input"]), r["expected"], r["name"])
	assert_gt(v["merge"].size(), 5)
	for r in v["merge"]:
		var got: Dictionary = SyncRules.merge_snapshot(r["input"]["local"], r["input"]["snapshot"], pack.levels, pack.worlds)
		_check(got, r["expected"], r["name"])
		# AC-39: the merge never gives less than the local input.
		var local: Dictionary = r["input"]["local"]
		assert_gte(got["xp"], local["xp"])
		for id in local["stars"]:
			assert_gte(got["stars"][id], local["stars"][id])
		for id in local["completed"]:
			assert_true(got["completed"].has(id))


func test_legacy_vectors() -> void:
	var pack: ContentPack = Vectors.pack()
	var v: Dictionary = Vectors.load_vectors("legacy.json")
	assert_eq(pack.legacy_level_ids(), v["levelIds"], "legacy ids are the five original levels")
	for r in v["sanitize"]:
		var payload: Dictionary = LegacyImport.sanitize(r["input"], v["levelIds"], pack.world_ids())
		_check(payload, r["expected"]["payload"], r["name"] + " payload")
		assert_eq(LegacyImport.canonical_json(payload), r["expected"]["canonical"], r["name"] + " canonical")
		assert_eq(LegacyImport.payload_hash(payload), r["expected"]["hash"], r["name"] + " hash")
	for r in v["canonical"]:
		var text: String = LegacyImport.canonical_json(r["input"])
		assert_eq(text, r["expected"]["canonical"], r["name"])
		assert_eq(text.sha256_text(), r["expected"]["hash"], r["name"] + " hash")


func test_every_vector_file_has_a_parity_test() -> void:
	# Each file is read by a test in tests/rules, tests/agents or tests/level. A new file must be added there first.
	var covered: Array = [
		"hash.json", "objectives.json", "rewards.json", "world.json", "sync.json", "legacy.json",
		"focus.json", "director.json", "companion.json", "policy.json", "level_machine.json",
	]
	var files: Array = Array(DirAccess.get_files_at("res://tests/vectors")).filter(func(f: String) -> bool: return f.ends_with(".json"))
	files.sort()
	covered.sort()
	assert_eq(files, covered)

extends GutTest
## AC-24, AC-25, AC-28: content rules.

var pack: ContentPack = Vectors.pack()


func test_bundled_pack_is_valid() -> void:
	assert_not_null(pack)
	assert_eq(ContentValidator.validate_pack(pack), [])
	assert_eq(pack.levels.size(), 10)


# AC-28
func test_line_validator_vectors() -> void:
	var banned: Array = pack.banned_prefixes
	assert_false(ContentValidator.validate_line("Hello, friend!", banned).is_empty(), "prefix hell")
	assert_eq(ContentValidator.validate_line("Hi there", banned), [])
	assert_eq(ContentValidator.validate_line("Welcome to the village", banned), [])
	assert_false(ContentValidator.validate_line("Faith Village", banned).is_empty(), "prefix faith")
	assert_false(ContentValidator.validate_line("A".repeat(101), banned).is_empty(), "over 100 characters")
	assert_eq(ContentValidator.validate_line("A".repeat(100), banned), [])
	assert_false(ContentValidator.validate_line("Room 5", banned).is_empty(), "digit")
	assert_false(ContentValidator.validate_line("Hi \u0645\u0631\u062d\u0628\u0627", banned).is_empty(), "arabic script")
	assert_false(ContentValidator.validate_line("", banned).is_empty(), "empty")
	assert_false(ContentValidator.validate_line("Do not be SLOW", banned).is_empty(), "case-insensitive")
	assert_eq(ContentValidator.validate_line("The glow of the sunset", banned), [], "prefix only at a word start")


func test_npc_file_passes_the_validator() -> void:
	var npcs: Variant = JsonUtil.load_file("res://data/npc/hub_npcs.json")
	assert_eq(ContentValidator.validate_npcs(npcs, pack.banned_prefixes), [])
	assert_between(npcs["npcs"].size(), 2, 3)
	for n in npcs["npcs"]:
		for l in n["lines"]:
			assert_lte(String(l["text"]).length(), 100)


func test_npc_validator_rejects_bad_files() -> void:
	var good: Dictionary = JsonUtil.load_file("res://data/npc/hub_npcs.json")
	var bad: Dictionary = good.duplicate(true)
	bad["npcs"][0]["lines"][0]["text"] = "Hello, friend!"
	assert_false(ContentValidator.validate_npcs(bad, pack.banned_prefixes).is_empty())
	bad = good.duplicate(true)
	bad["reviewStatus"] = "reviewed"
	assert_false(ContentValidator.validate_npcs(bad, pack.banned_prefixes).is_empty(), "must stay pending review")
	bad = good.duplicate(true)
	bad["npcs"][1]["lines"][0]["text"] = "I have 3 apples."
	assert_false(ContentValidator.validate_npcs(bad, pack.banned_prefixes).is_empty())


# AC-25
func test_new_levels_use_existing_concepts_and_are_pending_review() -> void:
	var board_levels: int = 0
	for l in pack.levels:
		for id in l["playConceptIds"] + l["discoverConceptIds"]:
			assert_false(pack.concept_by_id(id).is_empty(), "%s uses unknown concept %s" % [l["id"], id])
		if l["playType"] == "match-board":
			board_levels += 1
			assert_true(l["objectiveProvisional"], "%s objective is provisional" % l["id"])
	assert_eq(board_levels, 5)
	for c in pack.concepts:
		assert_eq(c["reviewStatus"], "pending-review")


func _mutated(edit: Callable) -> Array:
	var raw: Dictionary = pack.raw.duplicate(true)
	edit.call(raw)
	return ContentValidator.validate_pack(ContentPack.from_dict(raw))


func test_pack_validator_rejects_damage() -> void:
	assert_false(_mutated(func(r: Dictionary) -> void: r["concepts"][0]["reviewStatus"] = "reviewed").is_empty(), "reviewed status")
	assert_false(_mutated(func(r: Dictionary) -> void: r["levels"][5]["playConceptIds"][0] = "nope").is_empty(), "unknown concept")
	assert_false(_mutated(func(r: Dictionary) -> void: r["levels"][0]["title"] = "\u0627\u0644\u0644\u0647").is_empty(), "arabic")
	assert_false(_mutated(func(r: Dictionary) -> void: r["concepts"][1]["id"] = r["concepts"][0]["id"]).is_empty(), "duplicate id")
	assert_false(_mutated(func(r: Dictionary) -> void: r["concepts"][0]["id"] = "caf\u00e9").is_empty(), "non-ASCII id")
	assert_false(_mutated(func(r: Dictionary) -> void: r["levels"][5]["board"]["layout"] = ["#.#.#", ".#.#.", "#.#.#", ".#.#.", "#.#.#"]).is_empty(), "no run of four")
	assert_false(_mutated(func(r: Dictionary) -> void: r["levels"][5]["board"]["layout"] = ["####", "####", "####", "####", "####"]).is_empty(), "too few columns")
	assert_false(_mutated(func(r: Dictionary) -> void: r["levels"][5].erase("board")).is_empty(), "board level without a board")
	assert_false(_mutated(func(r: Dictionary) -> void: r["companion"]["lines"]["correct"] = []).is_empty(), "companion event without lines")
	assert_false(_mutated(func(r: Dictionary) -> void: r["companion"]["lines"]["correct"][0]["text"] = "Well done 10 times").is_empty(), "digit in companion")
	assert_false(_mutated(func(r: Dictionary) -> void: r["levels"][0]["objectiveRule"] = {"type": "nope"}).is_empty(), "bad rule")
	assert_false(_mutated(func(r: Dictionary) -> void: r.erase("bannedPrefixes")).is_empty(), "missing key")


func test_objective_rule_depth_limit() -> void:
	var rule: Dictionary = {"type": "all_items_eventually_correct"}
	for i in 3:
		rule = {"type": "all_of", "rules": [rule]}
	assert_true(Objectives.is_valid_rule(rule), "depth 4 is allowed")
	assert_false(Objectives.is_valid_rule({"type": "all_of", "rules": [rule]}), "depth 5 is refused")


# AC-24: no Arabic script in the game content or the bundled data.
func test_no_arabic_script_in_game_data() -> void:
	var files: Array = []
	for dir in ["res://data", "res://data/npc"]:
		for f in DirAccess.get_files_at(dir):
			if f.ends_with(".json"):
				files.append(dir.path_join(f))
	assert_gte(files.size(), 2)
	for path in files:
		assert_false(ContentValidator.has_arabic(FileAccess.get_file_as_string(path)), path)

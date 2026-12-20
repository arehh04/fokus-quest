extends GutTest
## AC-1: Focus, Quest Director, Companion and Content policy reproduce the golden vectors.


func _check(actual: Variant, expected: Variant, label: String) -> void:
	assert_eq(Vectors.diff(actual, expected), "", label)


func test_focus_evaluate_vectors() -> void:
	var v: Dictionary = Vectors.load_vectors("focus.json")
	assert_gt(v["evaluate"].size(), 5)
	for r in v["evaluate"]:
		_check(FocusAgent.evaluate(r["input"]), r["expected"], r["name"])


func test_focus_decide_vectors() -> void:
	var v: Dictionary = Vectors.load_vectors("focus.json")
	for r in v["decide"]:
		_check(FocusAgent.decide(r["input"]["signals"], r["input"]["state"]), r["expected"], r["name"])


func test_focus_start_level_and_constraints_vectors() -> void:
	var v: Dictionary = Vectors.load_vectors("focus.json")
	for r in v["startLevel"]:
		_check(FocusAgent.start_level(r["input"]["state"], r["input"]["levelId"]), r["expected"], r["name"])
	for r in v["constraintsFromState"]:
		_check(FocusAgent.constraints_from_state(r["input"]["state"]), r["expected"], r["name"])


func _input_for(r: Dictionary) -> Dictionary:
	# The expected input lists the stats and constraints it was built from; rebuild it from them.
	var e: Dictionary = r["expected"]
	var stats: Dictionary = {}
	for i in e["items"]:
		stats[i["itemId"]] = {"firstTryRate": i["firstTryRate"], "attempts": i["attempts"], "lastCorrect": i["lastCorrect"]}
	return QuestDirector.director_input_for(Vectors.pack(), e["levelId"], e["stage"], stats, e["constraints"], "demo")


func test_director_input_vectors() -> void:
	var v: Dictionary = Vectors.load_vectors("director.json")
	assert_gt(v["directorInputFor"].size(), 10)
	for r in v["directorInputFor"]:
		_check(_input_for(r), r["expected"], r["name"])


func test_director_plan_and_bounds_vectors() -> void:
	var v: Dictionary = Vectors.load_vectors("director.json")
	for r in v["planDeterministic"]:
		_check(QuestDirector.plan_deterministic(r["input"]), r["expected"], r["name"])
	for r in v["countBounds"]:
		_check(QuestDirector.count_bounds(r["input"]), r["expected"], r["name"])


func test_director_validate_plan_vectors() -> void:
	var v: Dictionary = Vectors.load_vectors("director.json")
	for r in v["validatePlan"]:
		var got: Dictionary = QuestDirector.validate_plan(r["input"]["candidate"], r["input"]["director"])
		var expected: Variant = r["expected"] if r["expected"] != null else {}
		_check(got, expected, r["name"])


func test_every_deterministic_plan_passes_validate_plan() -> void:
	var v: Dictionary = Vectors.load_vectors("director.json")
	for r in v["planDeterministic"]:
		var plan: Dictionary = QuestDirector.plan_deterministic(r["input"])
		assert_false(QuestDirector.validate_plan(plan, r["input"]).is_empty(), r["name"])


func test_companion_vectors() -> void:
	var pack: ContentPack = Vectors.pack()
	var rows: Array = Vectors.load_vectors("companion.json")
	assert_gt(rows.size(), 40)
	for r in rows:
		_check(Companion.choose_line(r["input"]["input"], pack.companion, r["input"]["seed"]), r["expected"], r["name"])


func test_policy_vectors() -> void:
	var pack: ContentPack = Vectors.pack()
	var v: Dictionary = Vectors.load_vectors("policy.json")
	for r in v["policy"]:
		var id: String = r["input"]["levelId"]
		var got: Dictionary = {
			"allowedActivities": ContentPolicy.allowed_activities(pack, id),
			"play": _ids(ContentPolicy.allowed_items(pack, id, "demo", "play")),
			"discover": _ids(ContentPolicy.allowed_items(pack, id, "demo", "discover")),
			"reviewedOnly": _ids(ContentPolicy.allowed_items(pack, id, "reviewed_only", "play")),
		}
		_check(got, r["expected"], r["name"])
	assert_gt(v["options"].size(), 10)
	for r in v["options"]:
		var i: Dictionary = r["input"]
		var pool: Array = ContentPolicy.allowed_items(pack, i["levelId"], "demo", "play")
		var got: Array = ContentPolicy.ordered_options(pack.concept_by_id(i["targetId"]), pool, i["optionCount"])
		_check(_ids(got), r["expected"], r["name"])


func _ids(concepts: Array) -> Array:
	var out: Array = []
	for c in concepts:
		out.append(c["id"])
	return out


# AC-36: the Focus rules on match levels.
func test_focus_on_match_board() -> void:
	var sig: Dictionary = {"responseTimesMs": [13000, 14000, 12000], "consecutiveIncorrect": 0, "msSinceLastInteraction": 0, "currentActivity": "match-board"}
	assert_eq(FocusAgent.evaluate(sig), [], "slow average on a board offers no hint")
	sig["currentActivity"] = "quick-tap"
	assert_eq(FocusAgent.evaluate(sig).size(), 1, "the same times on quick-tap offer a hint")
	var wrong: Dictionary = {"responseTimesMs": [], "consecutiveIncorrect": 3, "msSinceLastInteraction": 0, "currentActivity": "match-board"}
	var kinds: Array = []
	for a in FocusAgent.evaluate(wrong):
		kinds.append(a["kind"])
		if a["kind"] == "switch-activity":
			assert_eq(a["switchTo"], "quick-tap")
	assert_true(kinds.has("simplify-choices") and kinds.has("switch-activity"))

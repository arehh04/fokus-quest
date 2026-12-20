extends GutTest
## AC-1, AC-2, AC-14, AC-15, AC-36: the level machine reproduces level_machine.json and keeps its invariants.

var pack: ContentPack = Vectors.pack()


func _snap(state: LevelState) -> Dictionary:
	return state.to_snapshot()


func _expected(after: Dictionary) -> Dictionary:
	# `objective` is the TypeScript reducer's own value (all items). The port uses the server rule, in `serverObjective`.
	var e: Dictionary = after.duplicate()
	e.erase("objective")
	return e


func _new(level_id: String, stats: Dictionary = {}) -> LevelState:
	return LevelMachine.init_level(pack, pack.level_by_id(level_id), FocusAgent.initial_state(), stats, 0)


func _play(state: LevelState) -> LevelState:
	var s: LevelState = state
	var n: int = s.level["discoverConceptIds"].size() if s.level["discoverStyle"] == "cards" else 1
	for i in n:
		s = LevelMachine.reduce(s, LevelActions.next_discover(1000 + i))
	return s


func test_replay_every_script_matches_the_vectors() -> void:
	var scripts: Array = Vectors.load_vectors("level_machine.json")
	assert_gte(scripts.size(), 9)
	for sc in scripts:
		var input: Dictionary = sc["input"]
		var state: LevelState = LevelMachine.init_level(pack, pack.level_by_id(input["levelId"]), FocusAgent.initial_state(), input["stats"], 0)
		assert_eq(Vectors.diff(_snap(state), _expected(input["initial"])), "", sc["name"] + " initial")
		var n: int = 0
		for step in sc["expected"]:
			state = LevelMachine.reduce(state, step["action"])
			n += 1
			assert_eq(Vectors.diff(_snap(state), _expected(step["after"])), "", "%s step %d %s" % [sc["name"], n, step["action"]["type"]])


# AC-2: the objective uses the server's evidence rule (answered Play items only).
func test_plan_of_three_of_five_items_uses_the_server_rule() -> void:
	var s: LevelState = _new("faith-village-6")
	s = LevelMachine.reduce(s, LevelActions.plan_arrived({"activityType": "match-board", "itemIds": ["solat", "zakat", "haji"], "optionCount": 3, "reasonKey": "all_items"}))
	s = _play(s)
	assert_eq(s.plan["itemIds"], ["solat", "zakat", "haji"], "the AI plan applies at the boundary")
	s = LevelMachine.reduce(s, LevelActions.answer("solat", true, 3000))
	s = LevelMachine.reduce(s, LevelActions.answer("zakat", false, 4000))
	s = LevelMachine.reduce(s, LevelActions.answer("zakat", true, 5000))
	s = LevelMachine.reduce(s, LevelActions.answer("haji", true, 6000))
	assert_true(LevelMachine.objective_result(s)["met"], "2 of 3 first tries meets the 0.5 ratio over the answered items")
	var rule: Dictionary = s.level["objectiveRule"]
	var items: Array = [s.evidence["solat"], s.evidence["zakat"], s.evidence["haji"]]
	assert_eq(LevelMachine.objective_result(s), Objectives.evaluate(rule, {"items": items}), "only the three answered items count")


func test_two_wrong_and_one_correct_is_three_tries() -> void:
	var s: LevelState = _play(_new("faith-village-8"))
	for a in [["solat", false], ["solat", false], ["solat", true]]:
		s = LevelMachine.reduce(s, LevelActions.answer(a[0], a[1], 4000))
	assert_eq(s.evidence["solat"]["triesInPlay"], 3)
	var rule_max_3: Dictionary = {"type": "all_of", "rules": [{"type": "all_items_eventually_correct"}, {"type": "max_tries_per_item", "max": 3}]}
	var rule_max_2: Dictionary = {"type": "all_of", "rules": [{"type": "all_items_eventually_correct"}, {"type": "max_tries_per_item", "max": 2}]}
	var ev: Dictionary = {"items": [s.evidence["solat"]]}
	assert_true(Objectives.evaluate(rule_max_3, ev)["met"], "3 tries meets max 3")
	assert_false(Objectives.evaluate(rule_max_2, ev)["met"], "3 tries does not meet max 2")


func test_level_result_feeds_rewards() -> void:
	var s: LevelState = _play(_new("faith-village-1"))
	for id in s.plan["itemIds"]:
		s = LevelMachine.reduce(s, LevelActions.answer(id, true, 3000))
	s = LevelMachine.reduce(s, LevelActions.finish_activity())
	s = LevelMachine.reduce(s, LevelActions.start_review_or_progress(9000))
	assert_eq(s.stage, "progress")
	var result: Dictionary = LevelMachine.level_result(s)
	assert_eq(result, {"firstTryCorrect": 5, "total": 5, "objectiveMet": true, "neededReview": false})
	var out: Dictionary = Rewards.complete_level(Progress.default_progress(), s.level, result, 0, pack.levels, pack.worlds)
	assert_eq(out["xpGained"], 45)
	assert_eq(out["starsEarned"], Rewards.stars_for(result, s.level))


# AC-14
func test_actions_in_the_wrong_stage_change_nothing() -> void:
	var s: LevelState = _new("faith-village-1")
	assert_same(LevelMachine.reduce(s, LevelActions.answer("solat", true, 10)), s, "answer during discover")
	assert_same(LevelMachine.reduce(s, LevelActions.finish_activity()), s, "finish during discover")
	assert_same(LevelMachine.reduce(s, LevelActions.start_review_or_progress(10)), s, "review during discover")
	assert_same(LevelMachine.reduce(s, LevelActions.idle_tick(99999)), s, "idle tick during discover")
	var p: LevelState = _play(s)
	assert_eq(p.stage, "play")
	assert_same(LevelMachine.reduce(p, LevelActions.next_discover(10)), p, "discover during play")
	assert_same(LevelMachine.reduce(p, LevelActions.start_play(10)), p, "start play during play")
	assert_same(LevelMachine.reduce(p, LevelActions.start_review_or_progress(10)), p, "review during play")


func test_a_break_never_loses_an_answer() -> void:
	var s: LevelState = _play(_new("faith-village-1"))
	s = LevelMachine.reduce(s, LevelActions.answer("syahadah", true, 3000))
	s = LevelMachine.reduce(s, LevelActions.open_break(4000))
	assert_eq(s.break_view, "rest")
	assert_same(LevelMachine.reduce(s, LevelActions.idle_tick(90000)), s, "no focus change while resting")
	s = LevelMachine.reduce(s, LevelActions.answer("solat", false, 5000))
	assert_eq(s.evidence["syahadah"]["triesInPlay"], 1, "the answer before the break is kept")
	assert_eq(s.evidence["solat"]["triesInPlay"], 1, "an answer during the break is recorded")
	s = LevelMachine.reduce(s, LevelActions.resume(6000))
	assert_eq(s.break_view, "")
	assert_true(s.simplified)
	assert_eq(s.evidence.size(), 2)


func test_reduce_never_mutates_its_input() -> void:
	var s: LevelState = _play(_new("faith-village-1"))
	var before: String = JSON.stringify(s.to_snapshot())
	LevelMachine.reduce(s, LevelActions.answer("solat", false, 4000))
	LevelMachine.reduce(s, LevelActions.open_break(4000))
	assert_eq(JSON.stringify(s.to_snapshot()), before)


# AC-15: no path lowers XP, stars or completed levels.
func test_property_rewards_and_merge_never_decrease_progress() -> void:
	var rng := Mulberry32.new(2024)
	var p: Dictionary = Progress.default_progress()
	var level_ids: Array = []
	for l in pack.levels:
		level_ids.append(l["id"])
	for round in 300:
		var before: Dictionary = p.duplicate(true)
		if rng.next_int(3) == 0:
			var snap: Dictionary = {"xpTotal": rng.next_int(500), "levels": [], "worlds": []}
			for id in level_ids:
				if rng.next_int(2) == 0:
					snap["levels"].append({"levelId": id, "bestStars": rng.next_int(5), "completions": rng.next_int(3)})
			p = SyncRules.merge_snapshot(p, snap, pack.levels, pack.worlds)
		else:
			var level: Dictionary = pack.level_by_id(level_ids[rng.next_int(level_ids.size())])
			var result: Dictionary = {"firstTryCorrect": rng.next_int(6), "total": 5, "objectiveMet": rng.next_int(2) == 0, "neededReview": rng.next_int(2) == 0}
			p = Rewards.complete_level(p, level, result, rng.next_int(8), pack.levels, pack.worlds)["progress"]
		assert_gte(p["xp"], before["xp"], "xp round %d" % round)
		for id in before["stars"]:
			assert_gte(p["stars"][id], before["stars"][id], "stars " + id)
		for id in before["completed"]:
			assert_true(p["completed"].has(id), "completed " + id)
		for id in before["revealed"]:
			assert_true(p["revealed"].has(id), "revealed " + id)


func test_property_random_actions_keep_evidence_monotonic() -> void:
	var rng := Mulberry32.new(7)
	var now: int = 0
	for run in 40:
		var level_id: String = "faith-village-%d" % (1 + rng.next_int(10))
		var s: LevelState = _new(level_id)
		for step in 60:
			now += 1000 * (1 + rng.next_int(30))
			var before: LevelState = s
			var items: Array = s.level["playConceptIds"]
			var a: Dictionary
			match rng.next_int(9):
				0: a = LevelActions.next_discover(now)
				1, 2, 3: a = LevelActions.answer(items[rng.next_int(items.size())], rng.next_int(2) == 0, now)
				4: a = LevelActions.idle_tick(now)
				5: a = LevelActions.touch(now)
				6: a = LevelActions.finish_activity()
				7: a = LevelActions.start_review_or_progress(now)
				_: a = LevelActions.open_break(now) if rng.next_int(2) == 0 else LevelActions.resume(now)
			s = LevelMachine.reduce(s, a)
			for id in before.evidence:
				assert_gte(s.evidence[id]["triesInPlay"], before.evidence[id]["triesInPlay"])
				assert_gte(s.evidence[id]["triesInReview"], before.evidence[id]["triesInReview"])
				if before.evidence[id]["eventuallyCorrect"]:
					assert_true(s.evidence[id]["eventuallyCorrect"])
			for id in before.first_try:
				assert_eq(s.first_try[id], before.first_try[id], "first try is never rewritten")
			assert_gte(s.counter, before.counter)
			assert_gte(s.coach_seq, before.coach_seq)
			assert_gte(s.adaptations.size(), before.adaptations.size())


# AC-36
func test_invalid_and_filler_swaps_dispatch_nothing() -> void:
	var s: LevelState = _play(_new("faith-village-6"))
	var none := ClueOutcome.new()
	assert_eq(MatchBridge.actions_for(none, 5000), [], "invalid or filler-only swap: no action")
	var wrong_before: int = s.consecutive_incorrect
	for a in MatchBridge.actions_for(none, 5000):
		s = LevelMachine.reduce(s, a)
	assert_eq(s.consecutive_incorrect, wrong_before)
	assert_eq(s.evidence.size(), 0)


func test_board_answers_map_to_actions_and_events() -> void:
	var s: LevelState = _play(_new("faith-village-6"))
	var out := ClueOutcome.new()
	out.answer = {"item_id": "solat", "correct": false, "chosen_item_id": "zakat"}
	var actions: Array = MatchBridge.actions_for(out, 7000)
	assert_eq(actions, [{"type": "ANSWER", "itemId": "solat", "correct": false, "at": 7000}])
	var payload: Dictionary = MatchBridge.answer_payload("a0", s, out, 7000)
	assert_eq(payload["activityType"], "match-board")
	assert_eq(payload["chosenItemId"], "zakat")
	assert_eq(payload["responseMs"], 6000, "time since the round started at 1000")
	assert_false(payload.has("score"), "the board score is never sent")
	out.answer = {"item_id": "solat", "correct": true, "chosen_item_id": "solat"}
	out.finished = true
	assert_eq(MatchBridge.actions_for(out, 8000).size(), 2, "answer then FINISH_ACTIVITY")


func test_two_wrong_in_a_row_simplify_the_board() -> void:
	var s: LevelState = _play(_new("faith-village-6"))
	s = LevelMachine.reduce(s, LevelActions.answer("syahadah", false, 5000))
	assert_false(s.simplified)
	s = LevelMachine.reduce(s, LevelActions.answer("syahadah", false, 90000))
	assert_true(s.simplified, "two incorrect answers simplify")
	assert_eq(LevelMachine.current_option_count(s), 2)
	assert_true(s.constraints["hintsEnabled"])


func test_slow_correct_answers_on_a_board_offer_no_hint() -> void:
	var s: LevelState = _play(_new("faith-village-6"))
	for i in 4:
		s = LevelMachine.reduce(s, LevelActions.answer(["syahadah", "solat", "zakat", "puasa"][i], true, 1000 + 40000 * (i + 1)))
	assert_false(s.constraints["hintsEnabled"])
	var q: LevelState = _play(_new("faith-village-1"))
	for i in 4:
		q = LevelMachine.reduce(q, LevelActions.answer(["syahadah", "solat", "zakat", "puasa"][i], true, 1000 + 40000 * (i + 1)))
	assert_true(q.constraints["hintsEnabled"], "the same pace on quick-tap does offer a hint")


func test_idle_thresholds_are_unchanged_and_touch_resets_them() -> void:
	var s: LevelState = _play(_new("faith-village-6"))
	var start: int = s.last_interaction_at
	s = LevelMachine.reduce(s, LevelActions.idle_tick(start + 19999))
	assert_false(s.nudge)
	s = LevelMachine.reduce(s, LevelActions.idle_tick(start + 20000))
	assert_true(s.nudge, "nudge at 20 s")
	s = LevelMachine.reduce(s, LevelActions.touch(start + 21000))
	assert_false(s.nudge, "board input clears the nudge")
	assert_eq(s.last_interaction_at, start + 21000)
	s = LevelMachine.reduce(s, LevelActions.idle_tick(start + 21000 + 45000))
	assert_eq(s.break_view, "offer", "break offer at 45 s of quiet")


# AC-26 (reducer part): late and unknown plans leave the deterministic plan in force.
func test_late_and_invalid_plans_leave_the_deterministic_plan() -> void:
	var s: LevelState = _play(_new("faith-village-1"))
	var frozen: Dictionary = s.plan.duplicate(true)
	s = LevelMachine.reduce(s, LevelActions.plan_arrived({"activityType": "match-pair", "itemIds": ["solat", "zakat", "haji"], "optionCount": 2, "reasonKey": "switch_for_variety"}))
	assert_eq(s.plan, frozen, "the plan of a running round is frozen")
	assert_false(s.pending_plan.is_empty(), "a valid plan waits for the boundary")
	var t: LevelState = _play(_new("faith-village-1"))
	var unknown: Dictionary = {"activityType": "quick-tap", "itemIds": ["nope", "solat", "zakat"], "optionCount": 3, "reasonKey": "all_items"}
	assert_same(LevelMachine.reduce(t, LevelActions.plan_arrived(unknown)), t, "unknown item ids are refused")

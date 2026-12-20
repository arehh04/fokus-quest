extends GutTest
## Debug-mode check: replaying every golden step list on a view leaves no mismatch for sync_to_model to find.

func before_each() -> void:
	MotionPrefs.reduced = true


func after_each() -> void:
	MotionPrefs.reduced = false
	MotionPrefs.time_scale = 1.0


func _replay(before: Board, res: Resolution, label: String) -> void:
	var holder := {}
	var view: BoardView = SceneHelpers.board_view(self, before.duplicate(), holder)
	autofree(view)
	holder["board"] = res.board
	view.play(res.steps)
	assert_eq(view.runner.last_mismatches, 0, "sync_to_model found no mismatch: " + label)
	assert_eq(view.state, BoardView.State.IDLE)


func test_every_answer_case_replays_without_mismatch() -> void:
	var n: int = 0
	for case in MatchHelpers.load_json("answer_cases.json"):
		var before := MatchHelpers.board_from(case["rows"], case["specials"])
		var res := Resolver.resolve(before, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]), int(case["target"]))
		_replay(before, res, case["name"])
		n += 1
	assert_gt(n, 5)


func test_every_special_case_replays_without_mismatch() -> void:
	for sc in GoldenCases._special_cases():
		var before := MatchHelpers.board_from(sc["rows"], true, 3)
		var res := Resolver.resolve(before, MatchHelpers.vec(sc["a"]), MatchHelpers.vec(sc["b"]), 0)
		_replay(before, res, sc["name"])


func test_clue_sequences_replay_without_mismatch_including_retheme_and_reshuffle() -> void:
	var cfgs: Array = [MatchHelpers.full_config(7, 7, MatchHelpers.CONCEPTS), MatchHelpers.shaped_config(MatchHelpers.CONCEPTS), MatchHelpers.full_config(5, 5, MatchHelpers.CONCEPTS, false)]
	var turns: int = 0
	for cfg in cfgs:
		for s in 12:
			var clue := ClueController.start(cfg, MatchHelpers.CONCEPTS, ["c0", "c1", "c2", "c3"], 3, s)
			var view := BoardView.new()
			add_child_autofree(view)
			view.bind(func() -> Board: return clue.board, Vector2(cfg.cols * 64, cfg.rows * 64))
			for _t in 6:
				if clue.index >= clue.clue_ids.size():
					break
				var m: Variant = HintFinder.first_target_move(clue.board, clue.target_kind())
				assert_not_null(m)
				var res := Resolver.resolve(clue.board, m["a"], m["b"], clue.target_kind())
				var out := clue.apply(res)
				var steps: Array = res.steps.duplicate()
				steps.append_array(out.steps)
				view.play(steps)
				assert_eq(view.runner.last_mismatches, 0, "seed %d turn %d" % [s, _t])
				turns += 1
	assert_gt(turns, 20)


func test_animated_replay_also_agrees() -> void:
	MotionPrefs.reduced = false
	MotionPrefs.time_scale = 0.01
	var cfg := MatchHelpers.full_config(6, 6, MatchHelpers.CONCEPTS)
	var clue := ClueController.start(cfg, MatchHelpers.CONCEPTS, ["c0", "c1"], 3, 5)
	var view := BoardView.new()
	add_child_autofree(view)
	view.bind(func() -> Board: return clue.board, Vector2(384, 384))
	for _t in 2:
		var m: Variant = HintFinder.first_target_move(clue.board, clue.target_kind())
		var res := Resolver.resolve(clue.board, m["a"], m["b"], clue.target_kind())
		var out := clue.apply(res)
		var steps: Array = res.steps.duplicate()
		steps.append_array(out.steps)
		view.play(steps)
		await wait_for_signal(view.timeline_finished, 5.0)
		assert_eq(view.runner.last_mismatches, 0)

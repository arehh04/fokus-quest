extends GutTest
## AC-16 (reduced motion) and AC-17 (watchdog), with a fake clock.

class StuckView:
	extends Node
	var synced: int = 0
	var begun: int = 0

	func begin_step(_step: Dictionary, _duration: float) -> Tween:
		begun += 1
		var t := create_tween()
		t.tween_interval(1000.0)
		return t

	func sync_to_model() -> int:
		synced += 1
		return 0


func after_each() -> void:
	MotionPrefs.reduced = false
	MotionPrefs.time_scale = 1.0


func _resolution_steps(rows: Array, a: Array, b: Array, target: int) -> Dictionary:
	var board: Board = MatchHelpers.board_from(rows, true, 7)
	var res: Resolution = Resolver.resolve(board, MatchHelpers.vec(a), MatchHelpers.vec(b), target)
	return {"before": board, "res": res}


func _case() -> Dictionary:
	for c in MatchHelpers.load_json("answer_cases.json"):
		if c["name"].contains("cascade"):
			return c
	return MatchHelpers.load_json("answer_cases.json")[0]


func test_reduced_motion_finishes_in_the_same_call_and_matches_the_animated_run() -> void:
	var c: Dictionary = _case()
	var r: Dictionary = _resolution_steps(c["rows"], c["a"], c["b"], int(c["target"]))
	var res: Resolution = r["res"]
	assert_gt(res.steps.size(), 1)
	# Reduced run.
	MotionPrefs.reduced = true
	var holder_a := {}
	var v_a: BoardView = SceneHelpers.board_view(self, (r["before"] as Board).duplicate(), holder_a)
	autofree(v_a)
	holder_a["board"] = res.board
	var finished: Array = [0]
	v_a.timeline_finished.connect(func() -> void: finished[0] += 1)
	v_a.play(res.steps)
	assert_eq(finished[0], 1, "finished before play() returned (one frame)")
	assert_eq(v_a.state, BoardView.State.IDLE)
	assert_eq(v_a.runner.last_mismatches, 0)
	assert_eq(v_a.runner.planned, 0.0)
	# Animated run, fast clock.
	MotionPrefs.reduced = false
	MotionPrefs.time_scale = 0.02
	var holder_b := {}
	var v_b: BoardView = SceneHelpers.board_view(self, (r["before"] as Board).duplicate(), holder_b)
	autofree(v_b)
	holder_b["board"] = res.board
	v_b.play(res.steps)
	assert_eq(v_b.state, BoardView.State.ANIMATING)
	await wait_for_signal(v_b.timeline_finished, 5.0)
	assert_eq(v_b.runner.last_mismatches, 0, "animated run agrees with the model")
	assert_eq(Array(v_a.view_cells), Array(v_b.view_cells), "same logical state with and without animation")


func test_watchdog_finishes_a_stuck_timeline() -> void:
	var runner := TimelineRunner.new()
	var view := StuckView.new()
	add_child_autofree(view)
	add_child_autofree(runner)
	runner.view = view
	var flags: Array = []
	runner.finished.connect(func(by_dog: bool) -> void: flags.append(by_dog))
	assert_true(runner.play([{"t": "swap", "a": 0, "b": 1}]))
	assert_true(runner.playing)
	assert_almost_eq(runner.planned, MotionPrefs.duration("swap"), 0.001)
	runner.advance(0.5)
	assert_true(runner.playing, "not yet: limit is 2 x planned + 0.5 s")
	runner.advance(0.5)
	assert_false(runner.playing)
	assert_eq(flags, [true])
	assert_eq(view.synced, 1, "sync_to_model ran on recovery")
	assert_eq(runner.warnings.size(), 1)
	assert_true(runner.play([{"t": "swap", "a": 0, "b": 1}]), "input is unlocked: a new timeline can start")


func test_a_second_play_while_running_is_ignored() -> void:
	var runner := TimelineRunner.new()
	var view := StuckView.new()
	add_child_autofree(view)
	add_child_autofree(runner)
	runner.view = view
	runner.play([{"t": "swap", "a": 0, "b": 1}])
	assert_false(runner.play([{"t": "swap", "a": 2, "b": 3}]))
	assert_eq(view.begun, 1)

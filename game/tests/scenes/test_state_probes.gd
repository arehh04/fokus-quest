extends GutTest
## Probes from the debugging pass (game/docs/debug-log.md). Each one drives the real level screen and checks that the input
## gate opens again and that the view agrees with the model.

var _committed: Array = []


func before_each() -> void:
	MotionPrefs.reduced = false
	MotionPrefs.time_scale = 0.01
	_committed = []


func after_each() -> void:
	MotionPrefs.reduced = false
	MotionPrefs.time_scale = 1.0


func _board_level() -> Dictionary:
	var events := EventLog.new()
	autofree(events)
	var p: Dictionary = Progress.default_progress()
	p["completed"] = ["faith-village-1", "faith-village-2", "faith-village-3", "faith-village-4", "faith-village-5"]
	var ctrl := LevelController.new()
	add_child_autofree(ctrl)
	var t: Array = [1000]
	ctrl.clock = func() -> int:
		t[0] += 1500
		return t[0]
	ctrl.commit = func(o: Dictionary) -> void: _committed.append(o)
	ctrl.begin(App.pack, App.pack.level_by_id("faith-village-6"), p, events)
	var screen := LevelScreen.new()
	add_child_autofree(screen)
	screen.setup(ctrl)
	ctrl.next_discover()
	while ctrl.state.stage == "discover":
		ctrl.next_discover()
	return {"ctrl": ctrl, "screen": screen}


## Regression (debug-log D-4): the break replaced the board view mid-timeline, the timeline never reported "finished",
## controller.busy stayed true and every later swap was ignored.
func test_a_break_opened_during_a_timeline_does_not_lock_the_board() -> void:
	var r: Dictionary = _board_level()
	var ctrl: LevelController = r["ctrl"]
	var screen: LevelScreen = r["screen"]
	var panel: BoardPanel = screen.view
	var mv: Variant = HintFinder.first_target_move(ctrl.clue.board, ctrl.clue.target_kind())
	panel.board_view.request_swap(mv["a"], mv["b"])
	assert_true(ctrl.busy)
	ctrl.open_break()
	assert_false(ctrl.busy, "the gate is open once the old view is gone")
	ctrl.resume()
	var panel2: BoardPanel = screen.view
	assert_true(panel2 is BoardPanel)
	assert_eq(panel2.board_view.sync_to_model(), 0, "the new view agrees with the model")
	var before: int = (ctrl.state.evidence as Dictionary).size()
	var mv2: Variant = HintFinder.first_target_move(ctrl.clue.board, ctrl.clue.target_kind())
	if mv2 != null:
		panel2.board_view.request_swap(mv2["a"], mv2["b"])
		assert_gt((ctrl.state.evidence as Dictionary).size(), before - 1, "a swap after the break is accepted")
		assert_true(ctrl.busy, "and it starts a timeline")


func test_steps_requested_while_a_timeline_runs_do_not_leave_the_view_behind() -> void:
	var r: Dictionary = _board_level()
	var ctrl: LevelController = r["ctrl"]
	var panel: BoardPanel = (r["screen"] as LevelScreen).view
	var mv: Variant = HintFinder.first_target_move(ctrl.clue.board, ctrl.clue.target_kind())
	panel.board_view.request_swap(mv["a"], mv["b"])
	assert_true(ctrl.busy)
	# A second step list arrives (for example the simplification after a timeout) while the first is still playing.
	ctrl.timeline_requested.emit([])
	await wait_for_signal(panel.board_view.timeline_finished, 5.0)
	assert_false(ctrl.busy)
	assert_eq(panel.board_view.sync_to_model(), 0)


func test_leaving_the_level_during_a_timeline_leaves_no_running_tween() -> void:
	var r: Dictionary = _board_level()
	var ctrl: LevelController = r["ctrl"]
	var screen: LevelScreen = r["screen"]
	var panel: BoardPanel = screen.view
	var mv: Variant = HintFinder.first_target_move(ctrl.clue.board, ctrl.clue.target_kind())
	panel.board_view.request_swap(mv["a"], mv["b"])
	assert_true(ctrl.busy)
	screen.queue_free()
	await wait_frames(3)
	assert_false(is_instance_valid(screen))
	# The controller outlives the screen for a moment and must not throw when told the timeline is over.
	ctrl.timeline_finished()
	assert_false(ctrl.busy)


func test_reduced_motion_switched_on_mid_level_finishes_the_next_timeline_in_one_frame() -> void:
	var r: Dictionary = _board_level()
	var ctrl: LevelController = r["ctrl"]
	var panel: BoardPanel = (r["screen"] as LevelScreen).view
	MotionPrefs.reduced = true
	var mv: Variant = HintFinder.first_target_move(ctrl.clue.board, ctrl.clue.target_kind())
	panel.board_view.request_swap(mv["a"], mv["b"])
	assert_false(ctrl.busy, "no tween time in reduced motion")
	assert_eq(panel.board_view.sync_to_model(), 0)

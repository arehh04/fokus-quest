extends GutTest
## A scripted headless run completes level 1 (quick tap, ported) and level 6 (match board) through the real views.

var _committed: Array = []


func before_each() -> void:
	MotionPrefs.reduced = true
	_committed = []


func after_each() -> void:
	MotionPrefs.reduced = false


func _start(level_id: String, progress: Dictionary) -> Dictionary:
	var events := EventLog.new()
	autofree(events)
	var ctrl := LevelController.new()
	add_child_autofree(ctrl)
	var t: Array = [1000]
	ctrl.clock = func() -> int:
		t[0] += 1500
		return t[0]
	ctrl.commit = func(o: Dictionary) -> void: _committed.append(o)
	ctrl.begin(App.pack, App.pack.level_by_id(level_id), progress, events)
	var screen := LevelScreen.new()
	add_child_autofree(screen)
	screen.setup(ctrl)
	return {"ctrl": ctrl, "screen": screen, "events": events}


func _click(screen: Control, text: String) -> void:
	var b := SceneHelpers.find_button(screen, text)
	assert_not_null(b, "button '%s' is on screen" % text)
	if b != null:
		b.pressed.emit()


## Plays whatever the screen shows until the level reaches Progress. `mistakes` wrong answers are made first on quick tap.
func _drive(screen: LevelScreen, ctrl: LevelController, mistakes: int = 0) -> void:
	var guard: int = 0
	var wrong_left: int = mistakes
	while ctrl.shown_stage != "progress" and guard < 300:
		guard += 1
		var v: Control = screen.view
		match ctrl.shown_stage:
			"discover":
				_click(screen, "Start playing" if SceneHelpers.find_button(screen, "Start playing") != null else "Next")
			"understand":
				_click(screen, "Start review" if SceneHelpers.find_button(screen, "Start review") != null else "Continue")
			_:
				if v is QuickTapView:
					var q: QuickTapView = v
					var cid: String = q.concept()["id"]
					if wrong_left > 0:
						for o in q.option_ids:
							if o != cid:
								q.choose(o)
								q.check()
								break
						wrong_left -= 1
					q.choose(cid)
					q.check()
					q.check()
				elif v is MatchPairView:
					var m: MatchPairView = v
					for id in m.item_ids.duplicate():
						m.pick_left(id)
						m.pick_right(id)
				elif v is SortView:
					var s: SortView = v
					for id in s.item_ids.duplicate():
						s.pick_item(id)
						s.put_in(String(ctrl.pack.concept_by_id(id)["group"]))
				elif v is BoardPanel:
					var p: BoardPanel = v
					var mv: Variant = HintFinder.first_target_move(ctrl.clue.board, ctrl.clue.target_kind())
					assert_not_null(mv)
					if mv == null:
						return
					p.board_view.request_swap(mv["a"], mv["b"])
				else:
					fail_test("unexpected view in stage %s" % ctrl.shown_stage)
					return
	assert_lt(guard, 300, "the level finished")


func test_level_1_quick_tap_completes_with_stars() -> void:
	var r: Dictionary = _start("faith-village-1", Progress.default_progress())
	_drive(r["screen"], r["ctrl"])
	assert_eq(r["ctrl"].shown_stage, "progress")
	assert_eq(_committed.size(), 1)
	var o: Dictionary = _committed[0]
	assert_eq(o["starsEarned"], 2)
	assert_eq(o["xpGained"], 45)
	assert_eq(o["progress"]["stars"]["faith-village-1"], 2)
	assert_true(o["progress"]["completed"].has("faith-village-1"))
	var types: Array = []
	for e in (r["events"] as EventLog).queue:
		types.append(e["type"])
	assert_eq(types[0], "attempt_started")
	assert_eq(types[-1], "attempt_completed")


func test_level_1_with_a_mistake_goes_through_review() -> void:
	var r: Dictionary = _start("faith-village-1", Progress.default_progress())
	_drive(r["screen"], r["ctrl"], 1)
	assert_eq(r["ctrl"].shown_stage, "progress")
	var o: Dictionary = _committed[0]
	assert_eq(o["starsEarned"], 2)
	var saw_review: bool = false
	for e in (r["events"] as EventLog).queue:
		if e["type"] == "answer" and e["payload"]["stage"] == "review":
			saw_review = true
	assert_true(saw_review, "a Review answer was recorded")


func test_level_6_match_board_completes_with_stars() -> void:
	var p: Dictionary = Progress.default_progress()
	p["completed"] = ["faith-village-1", "faith-village-2", "faith-village-3", "faith-village-4", "faith-village-5"]
	var r: Dictionary = _start("faith-village-6", p)
	assert_eq(r["ctrl"].state.plan["activityType"], "match-board")
	_drive(r["screen"], r["ctrl"])
	assert_eq(r["ctrl"].shown_stage, "progress")
	assert_eq(_committed.size(), 1)
	var o: Dictionary = _committed[0]
	assert_eq(o["starsEarned"], 2)
	assert_eq(o["progress"]["stars"]["faith-village-6"], 2)
	var answers: int = 0
	for e in (r["events"] as EventLog).queue:
		if e["type"] == "answer":
			answers += 1
			assert_eq(e["payload"]["activityType"], "match-board")
			assert_eq(e["payload"]["chosenItemId"], e["payload"]["itemId"], "a target swap answers correctly")
			assert_false(e["payload"].has("score"), "board score is never sent")
			assert_eq(e["payload"].keys().size(), 6)
	assert_eq(answers, r["ctrl"].state.plan["itemIds"].size())


func test_the_screen_change_waits_for_the_timeline_but_the_answer_does_not() -> void:
	MotionPrefs.reduced = false
	MotionPrefs.time_scale = 0.01
	var p: Dictionary = Progress.default_progress()
	p["completed"] = ["faith-village-1", "faith-village-2", "faith-village-3", "faith-village-4", "faith-village-5"]
	var r: Dictionary = _start("faith-village-6", p)
	var ctrl: LevelController = r["ctrl"]
	var screen: LevelScreen = r["screen"]
	_click(screen, "Start playing")
	assert_eq(ctrl.shown_stage, "play")
	var before: int = (ctrl.state.evidence as Dictionary).size()
	var mv: Variant = HintFinder.first_target_move(ctrl.clue.board, ctrl.clue.target_kind())
	(screen.view as BoardPanel).board_view.request_swap(mv["a"], mv["b"])
	assert_eq((ctrl.state.evidence as Dictionary).size(), before + 1, "the answer is in the model at once")
	assert_true(ctrl.busy, "the timeline is still playing")
	await wait_for_signal((screen.view as BoardPanel).board_view.timeline_finished, 5.0)
	assert_false(ctrl.busy)

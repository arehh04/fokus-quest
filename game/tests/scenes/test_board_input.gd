extends GutTest
## AC-30: swipe, tap-tap and keyboard each produce the same swap and the same board.

var _requests: Array = []


func before_each() -> void:
	MotionPrefs.reduced = true
	_requests = []


func after_each() -> void:
	MotionPrefs.reduced = false


func _round(seed_value: int) -> Dictionary:
	var cfg := MatchHelpers.full_config(5, 5, MatchHelpers.CONCEPTS)
	var clue := ClueController.start(cfg, MatchHelpers.CONCEPTS, ["c0", "c1", "c2"], 3, seed_value)
	var holder := {}
	var view: BoardView = SceneHelpers.board_view(self, clue.board, holder)
	autofree(view)
	holder["board"] = clue.board
	var provider := func() -> Board: return clue.board
	view.model_provider = provider
	view.swap_requested.connect(func(a: Vector2i, b: Vector2i) -> void:
		_requests.append([a, b])
		var res := Resolver.resolve(clue.board, a, b, clue.target_kind())
		var out := clue.apply(res)
		var steps: Array = res.steps.duplicate()
		steps.append_array(out.steps)
		view.play(steps))
	return {"clue": clue, "view": view}


func _swipe(view: BoardView, a: Vector2i, b: Vector2i) -> void:
	view._gui_input(SceneHelpers.mouse(SceneHelpers.center(view, a), true))
	view._gui_input(SceneHelpers.mouse(SceneHelpers.center(view, b), false))


func _tap_tap(view: BoardView, a: Vector2i, b: Vector2i) -> void:
	for c in [a, b]:
		view._gui_input(SceneHelpers.mouse(SceneHelpers.center(view, c), true))
		view._gui_input(SceneHelpers.mouse(SceneHelpers.center(view, c), false))


func _keyboard(view: BoardView, a: Vector2i, b: Vector2i) -> void:
	var first: int = view.cursor
	var start := Vector2i(first % view.cols, first / view.cols)
	while start.x < a.x:
		view._gui_input(SceneHelpers.key(KEY_RIGHT))
		start.x += 1
	while start.y < a.y:
		view._gui_input(SceneHelpers.key(KEY_DOWN))
		start.y += 1
	view._gui_input(SceneHelpers.key(KEY_SPACE))
	var d: Vector2i = b - a
	var code: Key = KEY_RIGHT if d.x > 0 else KEY_LEFT if d.x < 0 else KEY_DOWN if d.y > 0 else KEY_UP
	view._gui_input(SceneHelpers.key(code))


func test_the_three_modes_make_the_same_swap_and_board() -> void:
	for seed_value in [3, 8, 21]:
		var boards: Array = []
		var swaps: Array = []
		var move: Dictionary = {}
		for mode in ["swipe", "tap", "key"]:
			_requests = []
			var r: Dictionary = _round(seed_value)
			var clue: ClueController = r["clue"]
			var view: BoardView = r["view"]
			if move.is_empty():
				move = HintFinder.first_target_move(clue.board, clue.target_kind())
			var a: Vector2i = move["a"]
			var b: Vector2i = move["b"]
			match mode:
				"swipe": _swipe(view, a, b)
				"tap": _tap_tap(view, a, b)
				"key": _keyboard(view, a, b)
			assert_eq(_requests.size(), 1, "%s: one swap request (seed %d)" % [mode, seed_value])
			swaps.append(_requests[0])
			boards.append(clue.board.to_json())
			assert_eq(view.runner.last_mismatches, 0)
		assert_eq(swaps[0], swaps[1], "swipe == tap")
		assert_eq(swaps[0], swaps[2], "swipe == keyboard")
		assert_eq(boards[0], boards[1])
		assert_eq(boards[0], boards[2])


func test_a_short_drag_is_a_tap_and_a_release_off_the_board_cancels() -> void:
	var r: Dictionary = _round(3)
	var view: BoardView = r["view"]
	var c := SceneHelpers.center(view, Vector2i(1, 1))
	view._gui_input(SceneHelpers.mouse(c, true))
	view._gui_input(SceneHelpers.mouse(c + Vector2(5, 0), false))
	assert_eq(view.selected, 1 * view.cols + 1, "under 12 px counts as a tap and selects")
	assert_eq(_requests.size(), 0)
	view.selected = -1
	view._gui_input(SceneHelpers.mouse(c, true))
	view._gui_input(SceneHelpers.mouse(Vector2(-200, -200), false))
	assert_eq(_requests.size(), 0, "release outside the board cancels")


func test_input_is_ignored_while_animating() -> void:
	var r: Dictionary = _round(3)
	var view: BoardView = r["view"]
	view.state = BoardView.State.ANIMATING
	_tap_tap(view, Vector2i(0, 0), Vector2i(1, 0))
	_swipe(view, Vector2i(0, 0), Vector2i(1, 0))
	assert_eq(_requests.size(), 0)

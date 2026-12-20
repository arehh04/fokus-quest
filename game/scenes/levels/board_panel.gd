class_name BoardPanel
extends HBoxContainer
## One match board round: the board, the clue bar and the legend. Connects the BoardView to the LevelController.

var ctrl: LevelController = null
var board_view: BoardView = null
var bar: ClueBar = null
var legend: BoardLegend = null
var available: Vector2 = Vector2(560, 520)


func setup(controller: LevelController, avail: Vector2 = Vector2.ZERO) -> void:
	ctrl = controller
	if avail != Vector2.ZERO:
		available = avail
	add_theme_constant_override("separation", 24)
	var center := CenterContainer.new()
	board_view = BoardView.new()
	center.add_child(board_view)
	add_child(center)
	var side := UI.vbox(14)
	side.custom_minimum_size.x = 300
	side.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	side.add_child(PendingBadge.new())
	bar = ClueBar.new()
	side.add_child(bar)
	legend = BoardLegend.new()
	side.add_child(legend)
	add_child(side)
	board_view.bind(Callable(ctrl, "model_board"), available)
	board_view.swap_requested.connect(_on_swap)
	board_view.hint_requested.connect(_on_hint)
	board_view.clue_shown.connect(_on_clue_shown)
	board_view.score_changed.connect(bar.set_score)
	board_view.answer_feedback.connect(func(_c: bool, _id: String) -> void: bar.show_feedback(ctrl.feedback_text))
	board_view.timeline_finished.connect(_on_timeline_finished)
	bar.hint_pressed.connect(_on_hint)
	ctrl.timeline_requested.connect(board_view.play)
	ctrl.changed.connect(_refresh)
	_refresh()
	_show_current_clue()
	legend.show_palette(ctrl.clue.board, ctrl.pack)


func touch() -> void:
	ctrl.touch()


func _on_swap(a: Vector2i, b: Vector2i) -> void:
	board_view.clear_hint()
	ctrl.swap(a, b)


func _on_hint() -> void:
	var m: Dictionary = ctrl.hint_move()
	if not m.is_empty():
		board_view.show_hint(m["a"], m["b"])


func _on_clue_shown(concept_id: String) -> void:
	var i: int = ctrl.clue.clue_ids.find(concept_id)
	bar.show_clue(ctrl.pack.concept_by_id(concept_id), i, ctrl.clue.clue_ids.size())


func _show_current_clue() -> void:
	var c: ClueController = ctrl.clue
	var i: int = mini(c.index, c.clue_ids.size() - 1)
	bar.show_clue(ctrl.pack.concept_by_id(c.clue_ids[i]), i, c.clue_ids.size())


func _refresh() -> void:
	board_view.hints_enabled = ctrl.hints_enabled()
	bar.set_hints(ctrl.hints_enabled())


func _on_timeline_finished() -> void:
	_show_current_clue()
	bar.set_score(ctrl.board_score)
	legend.show_palette(ctrl.clue.board, ctrl.pack)
	ctrl.timeline_finished()

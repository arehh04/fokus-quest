class_name BoardView
extends Control
## Draws one board and turns input into swap requests. Holds a TileNode per cell and a TimelineRunner; never decides a rule.
##
## The model (a Board owned by ClueController) already holds the final state when a timeline starts. The view tracks its own copy
## of the cells while it applies the steps (view_cells), and sync_to_model() compares that copy and the tile nodes with the model,
## reports the number of differing cells, and snaps everything to the model. A non-zero count is an animation bug.

signal swap_requested(a: Vector2i, b: Vector2i)
signal hint_requested
signal answer_feedback(correct: bool, concept_id: String)
signal clue_shown(concept_id: String)
signal score_changed(total: int)
signal timeline_finished

enum State { IDLE, ANIMATING }

const SWIPE_MIN: float = 12.0
const MAX_TILE: float = 96.0

var state: int = State.IDLE
## Returns the Board that the view must agree with.
var model_provider: Callable = Callable()
var view_cells: PackedInt32Array = PackedInt32Array()
var runner: TimelineRunner = null
var cols: int = 0
var rows: int = 0
var tile: float = 64.0
var tokens: Array = []
var cursor: int = -1
var selected: int = -1
var hints_enabled: bool = false
var mismatch_log: Array = []

var _tiles: Array = []
var _board_layer: Control = null
var _cursor_node: Panel = null
var _select_node: Panel = null
var _hint_nodes: Array = []
var _press_cell: int = -1
var _press_pos: Vector2 = Vector2.ZERO


func _ready() -> void:
	focus_mode = Control.FOCUS_ALL
	mouse_filter = Control.MOUSE_FILTER_STOP
	clip_contents = true
	accessibility_name = "Puzzle board. Use the arrow keys to move, Space to pick a tile, then an arrow key to swap."
	_ensure_runner()


func _ensure_runner() -> void:
	if runner == null:
		runner = TimelineRunner.new()
		runner.view = self
		add_child(runner)
		runner.finished.connect(_on_runner_finished)
	if _board_layer == null:
		_board_layer = Control.new()
		_board_layer.mouse_filter = Control.MOUSE_FILTER_IGNORE
		add_child(_board_layer)


## Builds the tiles from the model's current board. `size` should be set by the caller before this (tile size comes from it).
func bind(provider: Callable, available: Vector2 = Vector2.ZERO) -> void:
	_ensure_runner()
	if available != Vector2.ZERO:
		size = available
	model_provider = provider
	var b: Board = model_provider.call()
	cols = b.cols
	rows = b.rows
	tokens = b.tokens
	_compute_tile()
	custom_minimum_size = board_pixel_size()
	size = board_pixel_size()
	view_cells = b.cells.duplicate()
	_rebuild_nodes()
	state = State.IDLE
	cursor = _first_playable()
	selected = -1
	_update_markers()


func _compute_tile() -> void:
	var avail: Vector2 = size
	var t: float = MAX_TILE
	if avail.x > 0.0 and avail.y > 0.0:
		t = minf(MAX_TILE, minf(avail.x / maxf(1, cols), avail.y / maxf(1, rows)))
	tile = maxf(floorf(t), Units.dp(48.0))


func board_pixel_size() -> Vector2:
	return Vector2(cols * tile, rows * tile)


func cell_pos(i: int) -> Vector2:
	return Vector2((i % cols) * tile, (i / cols) * tile)


func cell_at(p: Vector2) -> int:
	if p.x < 0.0 or p.y < 0.0 or p.x >= cols * tile or p.y >= rows * tile:
		return -1
	return int(p.y / tile) * cols + int(p.x / tile)


func _first_playable() -> int:
	for i in view_cells.size():
		if Board.is_matchable(view_cells[i]):
			return i
	return -1


# ---------------------------------------------------------------- tiles

func _rebuild_nodes() -> void:
	# Frees every child of the layer (tiles, tiles still fading out after an interrupted tween, markers, hints).
	for n in _board_layer.get_children():
		_board_layer.remove_child(n)
		n.free()
	_hint_nodes.clear()
	_tiles.clear()
	_tiles.resize(view_cells.size())
	for i in view_cells.size():
		if view_cells[i] >= 0:
			_tiles[i] = _make_tile(i, view_cells[i])


func _token_path(kind: int) -> String:
	var n_concepts: int = tokens.size() - 2
	if kind < n_concepts:
		return "res://assets/own/tokens/token_%d.svg" % (kind % 6)
	return "res://assets/own/tokens/filler_%d.svg" % clampi(kind - n_concepts, 0, 1)


func _make_tile(i: int, v: int) -> Control:
	var n := Control.new()
	n.mouse_filter = Control.MOUSE_FILTER_IGNORE
	n.size = Vector2(tile, tile)
	n.position = cell_pos(i)
	n.pivot_offset = Vector2(tile, tile) / 2.0
	_paint(n, v)
	_board_layer.add_child(n)
	return n


func _paint(n: Control, v: int) -> void:
	for c in n.get_children():
		n.remove_child(c)
		c.free()
	n.set_meta("v", v)
	var art := TextureRect.new()
	art.texture = UI.tex(_token_path(Board.kind_of(v)))
	art.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	art.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	art.mouse_filter = Control.MOUSE_FILTER_IGNORE
	art.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	art.offset_left = 3
	art.offset_top = 3
	art.offset_right = -3
	art.offset_bottom = -3
	n.add_child(art)
	var sp: int = Board.special_of(v)
	if sp > 0:
		var o := TextureRect.new()
		o.texture = UI.tex(["", "res://assets/own/tokens/special_row.svg", "res://assets/own/tokens/special_col.svg", "res://assets/own/tokens/special_pulse.svg"][sp])
		o.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		o.mouse_filter = Control.MOUSE_FILTER_IGNORE
		o.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		n.add_child(o)
	if Board.is_locked(v):
		var c := TextureRect.new()
		c.texture = UI.tex("res://assets/own/tokens/cloud.svg")
		c.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		c.mouse_filter = Control.MOUSE_FILTER_IGNORE
		c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
		n.add_child(c)


# ---------------------------------------------------------------- steps (view side only)

## Applies one step to view_cells and the tile nodes at once, and returns a Tween that animates the nodes to their places
## (null when duration is 0 or nothing moves). Only presentation lives in the tween; the state change is not in a callback.
func begin_step(step: Dictionary, duration: float) -> Tween:
	var tw: Tween = null
	if duration > 0.0 and is_inside_tree():
		tw = create_tween().set_parallel(true)
		tw.tween_interval(duration)
	match String(step["t"]):
		"swap":
			var a: int = step["a"]
			var b: int = step["b"]
			_swap_cells(a, b)
			_move_to_cell(a, tw, duration)
			_move_to_cell(b, tw, duration)
		"reject":
			for i in [step["a"], step["b"]]:
				var n: Control = _tiles[i]
				if tw != null and n != null:
					var home: Vector2 = cell_pos(i)
					var s := create_tween()
					s.tween_property(n, "position", home + Vector2(6, 0), duration / 4.0)
					s.tween_property(n, "position", home - Vector2(6, 0), duration / 2.0)
					s.tween_property(n, "position", home, duration / 4.0)
		"clear":
			for i in step["cells"]:
				_remove_cell(i, tw, duration)
		"special_fire":
			for i in step["cells"]:
				if view_cells[i] >= 0 and not Board.is_locked(view_cells[i]):
					_remove_cell(i, tw, duration)
		"unlock":
			for i in step["cells"]:
				view_cells[i] = view_cells[i] & ~Board.LOCKED_BIT
				if _tiles[i] != null:
					_paint(_tiles[i], view_cells[i])
		"special_spawn":
			var cell: int = step["cell"]
			view_cells[cell] = Board.make(step["kind"], step["special"])
			_put_node(cell, view_cells[cell])
			if tw != null:
				_tiles[cell].scale = Vector2(0.2, 0.2)
				tw.tween_property(_tiles[cell], "scale", Vector2.ONE, duration)
		"fall":
			for m in step["moves"]:
				var from: int = m["from"]
				var to: int = m["to"]
				view_cells[to] = view_cells[from]
				view_cells[from] = Board.EMPTY
				_tiles[to] = _tiles[from]
				_tiles[from] = null
			for m in step["moves"]:
				_move_to_cell(m["to"], tw, duration)
		"spawn":
			for t in step["tiles"]:
				var cell: int = t["cell"]
				view_cells[cell] = Board.make(t["kind"])
				_put_node(cell, view_cells[cell])
				if tw != null:
					var from_row: int = t["from_row"]
					var target: Vector2 = cell_pos(cell)
					_tiles[cell].position = Vector2(target.x, from_row * tile)
					tw.tween_property(_tiles[cell], "position", target, duration)
		"reshuffle":
			for m in step["moves"]:
				view_cells[m["cell"]] = m["to"]
				_put_node(m["cell"], m["to"])
				if tw != null:
					_tiles[m["cell"]].scale = Vector2(0.3, 0.3)
					tw.tween_property(_tiles[m["cell"]], "scale", Vector2.ONE, duration)
		"retheme":
			for ch in step["changes"]:
				var c: int = ch["cell"]
				view_cells[c] = (view_cells[c] & ~15) | int(ch["to"])
				_put_node(c, view_cells[c])
				if tw != null:
					_tiles[c].modulate = Color(1, 1, 1, 0.2)
					tw.tween_property(_tiles[c], "modulate", Color.WHITE, duration)
		"answer":
			answer_feedback.emit(step["correct"], step["concept_id"])
		"clue":
			clue_shown.emit(step["concept_id"])
		"score":
			score_changed.emit(int(step["total"]))
	return tw


func _swap_cells(a: int, b: int) -> void:
	var t: int = view_cells[a]
	view_cells[a] = view_cells[b]
	view_cells[b] = t
	var n: Control = _tiles[a]
	_tiles[a] = _tiles[b]
	_tiles[b] = n


func _move_to_cell(i: int, tw: Tween, duration: float) -> void:
	var n: Control = _tiles[i]
	if n == null:
		return
	if tw != null:
		tw.tween_property(n, "position", cell_pos(i), duration)
	else:
		n.position = cell_pos(i)


func _remove_cell(i: int, tw: Tween, duration: float) -> void:
	view_cells[i] = Board.EMPTY
	var n: Control = _tiles[i]
	_tiles[i] = null
	if n == null:
		return
	if tw != null:
		tw.tween_property(n, "scale", Vector2(0.1, 0.1), duration)
		tw.tween_callback(n.queue_free).set_delay(duration)
	else:
		n.queue_free()


func _put_node(i: int, v: int) -> void:
	if _tiles[i] != null:
		_paint(_tiles[i], v)
		_tiles[i].position = cell_pos(i)
		_tiles[i].scale = Vector2.ONE
	else:
		_tiles[i] = _make_tile(i, v)


## Compares the view with the model, logs a warning when they differ, then snaps the view to the model. Returns the number of cells
## that differed (state copy or node). 0 means the animation was faithful.
func sync_to_model() -> int:
	var model: Board = model_provider.call()
	var bad: int = 0
	for i in model.cells.size():
		var node_v: int = Board.VOID
		if i < _tiles.size() and _tiles[i] != null and is_instance_valid(_tiles[i]) and not _tiles[i].is_queued_for_deletion():
			node_v = int(_tiles[i].get_meta("v", -9))
		if view_cells[i] != model.cells[i] or node_v != model.cells[i]:
			bad += 1
	if bad > 0:
		var entry := {"cells": bad, "steps": ""}
		mismatch_log.append(entry)
		if OS.is_debug_build():
			push_warning("BoardView.sync_to_model: %d cells differed from the model" % bad)
	view_cells = model.cells.duplicate()
	_rebuild_nodes()
	_update_markers()
	return bad


## Plays a step list. Input is ignored until the runner reports finished.
func play(steps: Array) -> void:
	_ensure_runner()
	if runner.playing:
		return
	state = State.ANIMATING
	runner.play(steps)


func _on_runner_finished(_by_watchdog: bool) -> void:
	state = State.IDLE
	timeline_finished.emit()


# ---------------------------------------------------------------- input

## The one entry point of all three input modes.
func request_swap(a: Vector2i, b: Vector2i) -> void:
	if state != State.IDLE:
		return
	swap_requested.emit(a, b)


func _vec(i: int) -> Vector2i:
	return Vector2i(i % cols, i / cols)


func _neighbour(i: int, dir: Vector2i) -> int:
	var c: int = i % cols + dir.x
	var r: int = i / cols + dir.y
	if c < 0 or r < 0 or c >= cols or r >= rows:
		return -1
	return r * cols + c


func _playable(i: int) -> bool:
	return i >= 0 and Board.is_matchable(view_cells[i])


func _gui_input(event: InputEvent) -> void:
	if state != State.IDLE or cols == 0:
		return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT:
		if event.pressed:
			grab_focus()
			_press_cell = cell_at(event.position)
			_press_pos = event.position
			_touch()
		else:
			_release(event.position)
			_press_cell = -1
		accept_event()
	elif event is InputEventKey and event.pressed and not event.echo:
		if _key(event):
			accept_event()


func _touch() -> void:
	var p: Node = get_parent()
	while p != null:
		if p.has_method("touch"):
			p.touch()
			return
		p = p.get_parent()


func _release(pos: Vector2) -> void:
	if _press_cell < 0:
		return
	var d: Vector2 = pos - _press_pos
	if d.length() >= SWIPE_MIN:
		if cell_at(pos) < 0 and not Rect2(Vector2.ZERO, board_pixel_size()).has_point(pos):
			selected = -1
			_update_markers()
			return
		var dir: Vector2i = Vector2i(signi(int(d.x)), 0) if absf(d.x) >= absf(d.y) else Vector2i(0, signi(int(d.y)))
		var other: int = _neighbour(_press_cell, dir)
		selected = -1
		_update_markers()
		if _playable(_press_cell) and _playable(other):
			request_swap(_vec(_press_cell), _vec(other))
		return
	_tap(_press_cell)


func _tap(i: int) -> void:
	if i < 0:
		selected = -1
	elif selected < 0:
		selected = i if _playable(i) else -1
	elif i == selected:
		selected = -1
	elif _adjacent(selected, i):
		var s: int = selected
		selected = -1
		_update_markers()
		request_swap(_vec(s), _vec(i))
		return
	else:
		selected = i if _playable(i) else -1
	if i >= 0:
		cursor = i
	_update_markers()


func _adjacent(a: int, b: int) -> bool:
	return absi(a % cols - b % cols) + absi(a / cols - b / cols) == 1


func _key(event: InputEventKey) -> bool:
	var dir := Vector2i.ZERO
	match event.keycode:
		KEY_LEFT: dir = Vector2i(-1, 0)
		KEY_RIGHT: dir = Vector2i(1, 0)
		KEY_UP: dir = Vector2i(0, -1)
		KEY_DOWN: dir = Vector2i(0, 1)
		KEY_SPACE, KEY_ENTER, KEY_KP_ENTER:
			_touch()
			if cursor >= 0:
				selected = -1 if selected == cursor else (cursor if _playable(cursor) else -1)
			_update_markers()
			return true
		KEY_ESCAPE:
			_touch()
			selected = -1
			_update_markers()
			return true
		KEY_H:
			_touch()
			if hints_enabled:
				hint_requested.emit()
			return true
		_:
			return false
	_touch()
	if cursor < 0:
		cursor = _first_playable()
	elif selected >= 0:
		var other: int = _neighbour(selected, dir)
		var s: int = selected
		selected = -1
		_update_markers()
		if _playable(other):
			request_swap(_vec(s), _vec(other))
		return true
	else:
		var n: int = _neighbour(cursor, dir)
		while n >= 0 and view_cells[n] == Board.VOID:
			n = _neighbour(n, dir)
		if n >= 0:
			cursor = n
	_update_markers()
	return true


# ---------------------------------------------------------------- markers

func _marker(color: Color, width: int) -> Panel:
	var p := Panel.new()
	p.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0, 0, 0, 0)
	sb.border_color = color
	sb.set_border_width_all(width)
	sb.set_corner_radius_all(10)
	p.add_theme_stylebox_override("panel", sb)
	p.size = Vector2(tile, tile)
	_board_layer.add_child(p)
	return p


func _update_markers() -> void:
	if _board_layer == null or cols == 0:
		return
	for m in [_cursor_node, _select_node]:
		if m != null and is_instance_valid(m):
			m.queue_free()
	_cursor_node = null
	_select_node = null
	if cursor >= 0 and (has_focus() or selected >= 0):
		_cursor_node = _marker(Color("1c5fd6"), 4)
		_cursor_node.position = cell_pos(cursor)
	if selected >= 0:
		_select_node = _marker(UI.GOLD, 6)
		_select_node.position = cell_pos(selected)


func _notification(what: int) -> void:
	if what == NOTIFICATION_FOCUS_ENTER or what == NOTIFICATION_FOCUS_EXIT:
		_update_markers()


func show_hint(a: Vector2i, b: Vector2i) -> void:
	clear_hint()
	for v in [a, b]:
		var m := _marker(Color("2aa7a0"), 6)
		m.position = cell_pos(v.y * cols + v.x)
		_hint_nodes.append(m)


func clear_hint() -> void:
	for m in _hint_nodes:
		if is_instance_valid(m):
			m.queue_free()
	_hint_nodes.clear()

class_name SceneHelpers
extends RefCounted
## Helpers for scene tests. Not a test file (no test_ prefix).

const CELL_PX: float = 64.0


## A BoardView bound to a Board that tests can swap out: holder["board"] is what sync_to_model compares with.
static func board_view(parent: Node, board: Board, holder: Dictionary) -> BoardView:
	var v := BoardView.new()
	holder["board"] = board
	parent.add_child(v)
	v.bind(func() -> Board: return holder["board"], Vector2(board.cols * CELL_PX, board.rows * CELL_PX))
	return v


static func mouse(pos: Vector2, pressed: bool) -> InputEventMouseButton:
	var e := InputEventMouseButton.new()
	e.button_index = MOUSE_BUTTON_LEFT
	e.pressed = pressed
	e.position = pos
	return e


static func key(code: Key) -> InputEventKey:
	var e := InputEventKey.new()
	e.keycode = code
	e.pressed = true
	return e


static func center(v: BoardView, cell: Vector2i) -> Vector2:
	return Vector2((cell.x + 0.5) * v.tile, (cell.y + 0.5) * v.tile)


## First Button under `node` whose text matches (or null).
static func find_button(node: Node, text: String) -> Button:
	if node is Button and (node as Button).text == text and (node as Button).is_visible_in_tree():
		return node
	for c in node.get_children():
		if c.is_queued_for_deletion():
			continue
		var b: Button = find_button(c, text)
		if b != null:
			return b
	return null


static func count_class(node: Node, cls: String) -> int:
	var n: int = 1 if node.is_class(cls) else 0
	for c in node.get_children():
		n += count_class(c, cls)
	return n

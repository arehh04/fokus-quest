class_name SwapValidator
extends RefCounted
## Read-only check of one swap. Returns {valid, reason, a, b}; a and b are the normalised cell indexes (lower first), or -1.
## Reasons: "" (valid), not_adjacent, blocked, no_match. Checks run in that order.


static func validate(board: Board, a: Vector2i, b: Vector2i) -> Dictionary:
	var inside: bool = _inside(board, a) and _inside(board, b)
	var adjacent: bool = inside and absi(a.x - b.x) + absi(a.y - b.y) == 1
	if not adjacent:
		return {"valid": false, "reason": "not_adjacent", "a": -1, "b": -1}
	var ia: int = board.idx(a.x, a.y)
	var ib: int = board.idx(b.x, b.y)
	if ia > ib:
		var t: int = ia
		ia = ib
		ib = t
	var va: int = board.cells[ia]
	var vb: int = board.cells[ib]
	if not Board.is_matchable(va) or not Board.is_matchable(vb):
		return {"valid": false, "reason": "blocked", "a": ia, "b": ib}
	if Board.special_of(va) > 0 or Board.special_of(vb) > 0:
		return {"valid": true, "reason": "", "a": ia, "b": ib}
	var swapped: PackedInt32Array = board.cells.duplicate()
	swapped[ia] = vb
	swapped[ib] = va
	for g in Matcher.find_cells(board.cols, board.rows, swapped):
		if g.cells.has(ia) or g.cells.has(ib):
			return {"valid": true, "reason": "", "a": ia, "b": ib}
	return {"valid": false, "reason": "no_match", "a": ia, "b": ib}


static func _inside(board: Board, v: Vector2i) -> bool:
	return v.x >= 0 and v.y >= 0 and v.x < board.cols and v.y < board.rows

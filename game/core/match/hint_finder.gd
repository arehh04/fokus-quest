class_name HintFinder
extends RefCounted
## Read-only move search. Never touches the random stream. Assumes the board is settled (no runs), as it always is between moves.
## Pair order is canonical: cells ascending, right neighbour first, then the one below.


static func _pairs(board: Board) -> Array:
	var out: Array = []
	for i in board.cells.size():
		if not Board.is_matchable(board.cells[i]):
			continue
		var c: int = board.col_of(i)
		var r: int = board.row_of(i)
		if c + 1 < board.cols:
			out.append([i, i + 1])
		if r + 1 < board.rows:
			out.append([i, i + board.cols])
	return out


## Returns null (no valid swap) or {special: bool, a_kind_run: bool, ...} as a small dictionary for the swap i, j.
## Swaps the two cells in place and restores them before returning.
static func _probe(board: Board, i: int, j: int) -> Variant:
	var vi: int = board.cells[i]
	var vj: int = board.cells[j]
	if not Board.is_matchable(vi) or not Board.is_matchable(vj):
		return null
	var special: bool = Board.special_of(vi) > 0 or Board.special_of(vj) > 0
	board.cells[i] = vj
	board.cells[j] = vi
	var ri: int = Matcher.run_length_at(board.cols, board.rows, board.cells, i)
	var rj: int = Matcher.run_length_at(board.cols, board.rows, board.cells, j)
	board.cells[i] = vi
	board.cells[j] = vj
	if not special and ri < 3 and rj < 3:
		return null
	return {
		"special": special,
		"kind_i": Board.kind_of(vj) if ri >= 3 else -1,
		"kind_j": Board.kind_of(vi) if rj >= 3 else -1,
	}


## Every valid swap as {a: Vector2i, b: Vector2i, answer_kind: int} (answer_kind is the wave-1 answer concept or -1).
static func find_moves(board: Board) -> Array:
	var out: Array = []
	for p in _pairs(board):
		if _probe(board, p[0], p[1]) == null:
			continue
		var swapped: PackedInt32Array = board.cells.duplicate()
		swapped[p[0]] = board.cells[p[1]]
		swapped[p[1]] = board.cells[p[0]]
		var ans: Variant = Resolver.answer_from_groups(board.n_concepts(), Matcher.find_cells(board.cols, board.rows, swapped), -1)
		out.append({"a": board.cell_vec(p[0]), "b": board.cell_vec(p[1]), "answer_kind": -1 if ans == null else ans["concept_kind"]})
	return out


static func has_move(board: Board) -> bool:
	for p in _pairs(board):
		if _probe(board, p[0], p[1]) != null:
			return true
	return false


static func has_target_move(board: Board, kind: int) -> bool:
	return first_target_move(board, kind) != null


## First swap whose wave 1 holds a group of `kind`: {a: Vector2i, b: Vector2i} or null.
static func first_target_move(board: Board, kind: int) -> Variant:
	for p in _pairs(board):
		var info: Variant = _probe(board, p[0], p[1])
		if info != null and (info["kind_i"] == kind or info["kind_j"] == kind):
			return {"a": board.cell_vec(p[0]), "b": board.cell_vec(p[1])}
	return null

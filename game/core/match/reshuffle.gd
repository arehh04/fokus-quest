class_name Reshuffle
extends RefCounted
## Restores the board invariants. I1: no run. I2: a valid move exists. I3: a move matches target_kind (when target_kind >= 0).
## Bounded work: target conversion, at most 50 shuffles, one constructive fallback.

const MAX_ATTEMPTS := 50


static func invariants_ok(board: Board, target_kind: int) -> bool:
	if not Matcher.find(board).is_empty():
		return false
	if not HintFinder.has_move(board):
		return false
	return target_kind < 0 or HintFinder.has_target_move(board, target_kind)


static func _eligible(board: Board) -> Array:
	var out: Array = []
	for i in board.cells.size():
		var v: int = board.cells[i]
		if Board.is_matchable(v) and Board.special_of(v) == 0:
			out.append(i)
	return out


static func _diff(before: PackedInt32Array, board: Board) -> Array:
	var moves: Array = []
	for i in before.size():
		if before[i] != board.cells[i]:
			moves.append({"cell": i, "from": before[i], "to": board.cells[i]})
	return moves


## Returns the steps it produced ([] when the invariants already held).
static func fix(board: Board, rng: Mulberry32, target_kind: int) -> Array:
	var steps: Array = []
	if invariants_ok(board, target_kind):
		return steps
	if target_kind >= 0:
		var have: int = 0
		for v in board.cells:
			if Board.is_matchable(v) and Board.kind_of(v) == target_kind:
				have += 1
		if have < 3:
			var eligible: Array = []
			for i in _eligible(board):
				if Board.kind_of(board.cells[i]) != target_kind:
					eligible.append(i)
			var changes: Array = []
			for _n in range(3 - have):
				if eligible.is_empty():
					break
				var j: int = rng.next_int(eligible.size())
				var cell: int = eligible[j]
				eligible.remove_at(j)
				changes.append({"cell": cell, "from": Board.kind_of(board.cells[cell]), "to": target_kind})
				board.cells[cell] = Board.make(target_kind)
			steps.append(Steps.retheme(changes))
			if invariants_ok(board, target_kind):
				return steps
	var start: PackedInt32Array = board.cells.duplicate()
	var cells_idx: Array = _eligible(board)
	for _attempt in MAX_ATTEMPTS:
		var kinds: Array = []
		for i in cells_idx:
			kinds.append(board.cells[i])
		for j in range(kinds.size() - 1, 0, -1):
			var k: int = rng.next_int(j + 1)
			var t: int = kinds[j]
			kinds[j] = kinds[k]
			kinds[k] = t
		for n in cells_idx.size():
			board.cells[cells_idx[n]] = kinds[n]
		if invariants_ok(board, target_kind):
			steps.append(Steps.reshuffle(_diff(start, board)))
			return steps
	_constructive(board, target_kind)
	steps.append(Steps.reshuffle(_diff(start, board)))
	return steps


## Pattern fill that cannot hold a run, then [t, t, x, t] in the first four-cell straight window that works. Draws nothing.
static func _constructive(board: Board, target_kind: int) -> void:
	var legal: Array = board.legal_kinds()
	var n: int = legal.size()
	for i in board.cells.size():
		if Board.is_matchable(board.cells[i]):
			board.cells[i] = Board.make(legal[(board.col_of(i) + 2 * board.row_of(i)) % n])
	var t: int = target_kind if target_kind >= 0 else legal[0]
	for i in board.cells.size():
		for dir in [1, board.cols]:
			var window: Array = []
			var c: int = board.col_of(i)
			var r: int = board.row_of(i)
			if dir == 1 and c + 3 >= board.cols:
				continue
			if dir != 1 and r + 3 >= board.rows:
				continue
			for s in 4:
				window.append(i + s * dir)
			var all_free: bool = true
			for w in window:
				if not Board.is_matchable(board.cells[w]):
					all_free = false
			if not all_free:
				continue
			var saved: Array = []
			for w in window:
				saved.append(board.cells[w])
			for x in legal:
				if x == t:
					continue
				var pattern: Array = [t, t, x, t]
				for s in 4:
					board.cells[window[s]] = Board.make(pattern[s])
				if invariants_ok(board, target_kind):
					return
			for s in 4:
				board.cells[window[s]] = saved[s]
	push_warning("Reshuffle: no constructive window found")

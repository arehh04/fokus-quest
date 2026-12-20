class_name Refill
extends RefCounted
## Fills empty cells and re-themes tiles, drawing one random value per placed tile.

static var _warned: bool = false


## Longest run that kind would form through cell i with the tiles that are there now.
static func run_through(board: Board, i: int, kind: int) -> int:
	var c: int = i % board.cols
	var r: int = i / board.cols
	var h: int = 1 + _extend(board, c, r, -1, 0, kind) + _extend(board, c, r, 1, 0, kind)
	var v: int = 1 + _extend(board, c, r, 0, -1, kind) + _extend(board, c, r, 0, 1, kind)
	return maxi(h, v)


static func _extend(board: Board, c: int, r: int, dx: int, dy: int, kind: int) -> int:
	var n: int = 0
	var x: int = c + dx
	var y: int = r + dy
	while x >= 0 and y >= 0 and x < board.cols and y < board.rows:
		var v: int = board.cells[y * board.cols + x]
		if not Board.is_matchable(v) or Board.kind_of(v) != kind:
			break
		n += 1
		x += dx
		y += dy
	return n


## One draw per call, except when every kind would form a run (then no draw, shortest run wins).
static func pick_kind(board: Board, i: int, rng: Mulberry32, locked: bool, lucky: bool) -> int:
	var legal: Array = board.legal_kinds()
	if locked or lucky:
		return legal[rng.next_int(legal.size())]
	var ok: Array = []
	for k in legal:
		if run_through(board, i, k) < 3:
			ok.append(k)
	if ok.is_empty():
		if not _warned:
			_warned = true
			push_warning("Refill: every kind forms a run, using the shortest run")
		var best: int = legal[0]
		var best_len: int = run_through(board, i, best)
		for k in legal:
			var n: int = run_through(board, i, k)
			if n < best_len:
				best = k
				best_len = n
		return best
	return ok[rng.next_int(ok.size())]


## Fills every empty cell. Returns [{cell, kind, from_row}] (columns ascending, segments bottom first, cells bottom first).
static func fill(board: Board, rng: Mulberry32) -> Array:
	var tiles: Array = []
	for c in board.cols:
		for seg in Gravity.segments(board, c):
			var empties: int = 0
			for r in range(seg[0], seg[1] + 1):
				if board.cells[r * board.cols + c] == Board.EMPTY:
					empties += 1
			for r in range(seg[1], seg[0] - 1, -1):
				var i: int = r * board.cols + c
				if board.cells[i] != Board.EMPTY:
					continue
				var kind: int = pick_kind(board, i, rng, false, board.config.lucky_refill)
				board.cells[i] = Board.make(kind)
				tiles.append({"cell": i, "kind": kind, "from_row": r - empties})
	return tiles


## Replaces every concept tile outside new_palette. Returns [] or one retheme step.
static func retheme(board: Board, new_palette: PackedInt32Array, rng: Mulberry32) -> Array:
	board.palette = new_palette
	var changes: Array = []
	for i in board.cells.size():
		var v: int = board.cells[i]
		if v < 0:
			continue
		var kind: int = Board.kind_of(v)
		if board.is_filler(kind) or new_palette.has(kind):
			continue
		var locked: bool = Board.is_locked(v)
		var nk: int = pick_kind(board, i, rng, locked, board.config.lucky_refill)
		board.cells[i] = Board.make(nk, Board.special_of(v), locked)
		changes.append({"cell": i, "from": kind, "to": nk})
	if changes.is_empty():
		return []
	return [Steps.retheme(changes)]

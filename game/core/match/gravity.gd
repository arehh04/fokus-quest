class_name Gravity
extends RefCounted
## Tiles fall inside column segments. Void and cloud cells split a column into segments.


## Segments of one column as [top_row, bottom_row], bottom segment first.
static func segments(board: Board, col: int) -> Array:
	var out: Array = []
	var r: int = board.rows - 1
	while r >= 0:
		var v: int = board.cells[r * board.cols + col]
		if v == Board.VOID or Board.is_locked(v):
			r -= 1
			continue
		var bottom: int = r
		while r >= 0:
			var w: int = board.cells[r * board.cols + col]
			if w == Board.VOID or Board.is_locked(w):
				break
			r -= 1
		out.append([r + 1, bottom])
	return out


## Returns moves [{from, to}] ordered by column, then segment bottom first, then destination row bottom first.
static func apply(board: Board) -> Array:
	var moves: Array = []
	for c in board.cols:
		for seg in segments(board, c):
			var write: int = seg[1]
			for r in range(seg[1], seg[0] - 1, -1):
				var v: int = board.cells[r * board.cols + c]
				if v == Board.EMPTY:
					continue
				if r != write:
					board.cells[write * board.cols + c] = v
					board.cells[r * board.cols + c] = Board.EMPTY
					moves.append({"from": r * board.cols + c, "to": write * board.cols + c})
				write -= 1
	return moves

class_name Specials
extends RefCounted
## Special tiles (should-have feature, switched by config.specials). All rules are data here.
## Values: 1 clears its row, 2 clears its column, 3 pulse (3x3).


## Playable cells hit by the special at `cell`, ascending. Clouds are included; the resolver unlocks them.
static func effect_cells(board: Board, cell: int, special: int) -> Array:
	var c: int = board.col_of(cell)
	var r: int = board.row_of(cell)
	var out: Array = []
	for i in board.cells.size():
		if board.cells[i] == Board.VOID:
			continue
		var x: int = board.col_of(i)
		var y: int = board.row_of(i)
		var hit: bool = false
		match special:
			1:
				hit = y == r
			2:
				hit = x == c
			3:
				hit = absi(x - c) <= 1 and absi(y - r) <= 1
		if hit:
			out.append(i)
	return out


## Returns null or {cell, special, kind}. `taken` holds cells already claimed this wave. `swap_cells` is [] after wave 1.
static func spawn_for_group(g: MatchGroup, taken: Dictionary, swap_cells: Array) -> Variant:
	var special: int = 0
	match g.shape:
		"line4":
			special = 1 if g.orientation == "h" else 2
		"line5", "l", "t":
			special = 3
		_:
			return null
	var pref: int = -1
	for c in g.cells:
		if swap_cells.has(c):
			pref = c
			break
	if pref == -1:
		match g.shape:
			"line4":
				pref = g.cells[1]
			"line5":
				pref = g.cells[g.cells.size() / 2]
			_:
				pref = g.shared if g.shared >= 0 else g.cells[0]
	for c in g.cells:
		if c >= pref and not taken.has(c):
			return {"cell": c, "special": special, "kind": g.kind}
	return null

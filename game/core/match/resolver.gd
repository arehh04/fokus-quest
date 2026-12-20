class_name Resolver
extends RefCounted
## One swap in, one Resolution out. Pure: the input board is not changed.


## Canonical answer from the groups of wave 1. null when no concept group exists.
static func answer_from_groups(n_concepts: int, groups: Array, target_kind: int) -> Variant:
	var best: MatchGroup = null
	for g in groups:
		if g.kind >= n_concepts:
			continue
		if g.kind == target_kind:
			return {"correct": true, "concept_kind": target_kind}
		if best == null or g.cells.size() > best.cells.size():
			best = g
	if best == null:
		return null
	return {"correct": false, "concept_kind": best.kind}


static func resolve(board_in: Board, a: Vector2i, b: Vector2i, target_kind: int) -> Resolution:
	var res := Resolution.new()
	var board: Board = board_in.duplicate()
	res.board = board
	var v: Dictionary = SwapValidator.validate(board_in, a, b)
	if not v["valid"]:
		res.valid = false
		res.reason = v["reason"]
		res.steps = [Steps.reject(v["a"], v["b"])]
		return res
	res.valid = true
	var ia: int = v["a"]
	var ib: int = v["b"]
	var tmp: int = board.cells[ia]
	board.cells[ia] = board.cells[ib]
	board.cells[ib] = tmp
	res.steps.append(Steps.swap(ia, ib))
	var forced: Array = []
	for c in [ia, ib]:
		if Board.special_of(board.cells[c]) > 0:
			forced.append(c)
	var wave: int = 1
	while wave <= 64:
		var groups: Array = Matcher.find(board)
		var forced_now: Array = forced if wave == 1 else []
		if groups.is_empty() and forced_now.is_empty():
			break
		var swap_cells: Array = [ia, ib] if wave == 1 else []
		for g in groups:
			res.steps.append(Steps.clear(g.cells, g.kind, wave))
		if wave == 1:
			res.answer = answer_from_groups(board.n_concepts(), groups, target_kind)
			if res.answer != null:
				res.steps.append(Steps.answer(res.answer["correct"], board.tokens[res.answer["concept_kind"]]))
		var clear: Dictionary = {}
		for g in groups:
			for c in g.cells:
				clear[c] = true
		for c in forced_now:
			clear[c] = true
		# Special firing: first in, first out, each special once per wave.
		var queue: Array = []
		var queued: Dictionary = {}
		var initial: Array = clear.keys()
		initial.sort()
		for c in initial:
			if Board.special_of(board.cells[c]) > 0:
				queue.append(c)
				queued[c] = true
		var unlocks: Dictionary = {}
		var fired: int = 0
		var qi: int = 0
		while qi < queue.size():
			var sc: int = queue[qi]
			qi += 1
			var eff: Array = Specials.effect_cells(board, sc, Board.special_of(board.cells[sc]))
			res.steps.append(Steps.special_fire(sc, eff))
			fired += 1
			var newly: Array = []
			for c in eff:
				if Board.is_locked(board.cells[c]):
					unlocks[c] = true
				elif not clear.has(c):
					clear[c] = true
					newly.append(c)
			for c in newly:
				if Board.special_of(board.cells[c]) > 0 and not queued.has(c):
					queue.append(c)
					queued[c] = true
		var cleared: Array = clear.keys()
		cleared.sort()
		for c in cleared:
			for n in _neighbours(board, c):
				if Board.is_locked(board.cells[n]):
					unlocks[n] = true
		if not unlocks.is_empty():
			var ul: Array = unlocks.keys()
			ul.sort()
			res.steps.append(Steps.unlock(ul))
			for c in ul:
				board.cells[c] = board.cells[c] & ~Board.LOCKED_BIT
		var spawns: Array = []
		if board.config.specials:
			var taken: Dictionary = {}
			for g in groups:
				var s: Variant = Specials.spawn_for_group(g, taken, swap_cells)
				if s != null:
					taken[s["cell"]] = true
					spawns.append(s)
					res.steps.append(Steps.special_spawn(s["cell"], s["special"], s["kind"]))
		for c in cleared:
			board.cells[c] = Board.EMPTY
		for s in spawns:
			board.cells[s["cell"]] = Board.make(s["kind"], s["special"])
		var moves: Array = Gravity.apply(board)
		if not moves.is_empty():
			res.steps.append(Steps.fall(moves))
		var tiles: Array = Refill.fill(board, board.rng)
		if not tiles.is_empty():
			res.steps.append(Steps.spawn(tiles))
		var delta: int = Score.wave_points(cleared.size(), wave, fired)
		board.score += delta
		res.score_delta += delta
		res.steps.append(Steps.score(delta, board.score, wave))
		wave += 1
	if not Matcher.find(board).is_empty() or not HintFinder.has_move(board):
		res.steps.append_array(Reshuffle.fix(board, board.rng, -1))
	return res


static func _neighbours(board: Board, i: int) -> Array:
	var out: Array = []
	var c: int = board.col_of(i)
	var r: int = board.row_of(i)
	if r > 0:
		out.append(i - board.cols)
	if c > 0:
		out.append(i - 1)
	if c + 1 < board.cols:
		out.append(i + 1)
	if r + 1 < board.rows:
		out.append(i + board.cols)
	return out

class_name Generator
extends RefCounted
## Builds a settled board from a seed.


## palette: concept kinds allowed to spawn. target_kind: the first clue's kind, or -1.
static func generate(config: BoardConfig, palette: PackedInt32Array, seed_value: int, target_kind: int) -> Board:
	var b := Board.new()
	b.config = config
	b.cols = config.cols
	b.rows = config.rows
	b.tokens = config.tokens
	b.palette = palette
	b.rng = Mulberry32.new(seed_value)
	b.cells.resize(b.cols * b.rows)
	for i in b.cells.size():
		b.cells[i] = Board.EMPTY if config.is_playable(i) else Board.VOID
	for i in b.cells.size():
		if b.cells[i] == Board.VOID:
			continue
		var locked: bool = config.is_cloud(i)
		b.cells[i] = Board.make(Refill.pick_kind(b, i, b.rng, locked, false), 0, locked)
	Reshuffle.fix(b, b.rng, target_kind)
	return b

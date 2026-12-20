class_name Board
extends RefCounted
## Row-major grid. Cell value: -1 void, -2 empty (only inside a wave), otherwise
## kind in bits 0-3, special in bits 4-5 (0 none, 1 clears row, 2 clears column, 3 pulse), locked (cloud) in bit 6.

const VOID := -1
const EMPTY := -2
const LOCKED_BIT := 64

var cols: int = 0
var rows: int = 0
var cells: PackedInt32Array = PackedInt32Array()
var tokens: Array = []
var palette: PackedInt32Array = PackedInt32Array()
var rng: Mulberry32 = Mulberry32.new(0)
var score: int = 0
var config: BoardConfig = null
var rng_state: int:
	get:
		return rng.state
	set(v):
		rng.state = v & 0xFFFFFFFF


static func make(kind: int, special: int = 0, locked: bool = false) -> int:
	return kind | (special << 4) | (LOCKED_BIT if locked else 0)


static func kind_of(v: int) -> int:
	return v & 15


static func special_of(v: int) -> int:
	return (v >> 4) & 3


static func is_locked(v: int) -> bool:
	return v >= 0 and (v & LOCKED_BIT) != 0


## True for a tile that can take part in a run (present and not a cloud).
static func is_matchable(v: int) -> bool:
	return v >= 0 and (v & LOCKED_BIT) == 0


func n_concepts() -> int:
	return tokens.size() - 2


func is_filler(kind: int) -> bool:
	return kind >= n_concepts()


func idx(col: int, row: int) -> int:
	return row * cols + col


func col_of(i: int) -> int:
	return i % cols


func row_of(i: int) -> int:
	return i / cols


func cell_vec(i: int) -> Vector2i:
	return Vector2i(i % cols, i / cols)


## Kinds that may spawn: palette concept kinds ascending, then the fillers.
func legal_kinds() -> Array:
	var out: Array = []
	var p: Array = Array(palette)
	p.sort()
	for k in p:
		out.append(k)
	var n: int = n_concepts()
	out.append(n)
	out.append(n + 1)
	return out


func count_kind(kind: int) -> int:
	var n: int = 0
	for v in cells:
		if v >= 0 and kind_of(v) == kind:
			n += 1
	return n


func duplicate() -> Board:
	var b := Board.new()
	b.cols = cols
	b.rows = rows
	b.cells = cells.duplicate()
	b.tokens = tokens.duplicate()
	b.palette = palette.duplicate()
	b.rng = Mulberry32.new(rng.state)
	b.score = score
	b.config = config
	return b


func retheme(new_palette: PackedInt32Array) -> Array:
	return Refill.retheme(self, new_palette, rng)


## Fixed key order so two runs can be compared as strings.
func to_json() -> String:
	var d: Dictionary = {}
	d["cols"] = cols
	d["rows"] = rows
	d["cells"] = Array(cells)
	d["palette"] = Array(palette)
	d["rng_state"] = rng.state
	d["score"] = score
	return JSON.stringify(d)


## Text form for fixtures: one string per row, tokens separated by spaces.
## Token: kind digit, then optional 'h' (row blast), 'v' (column blast), 'p' (pulse), '*' (cloud). '.' is void.
func to_rows() -> Array:
	var out: Array = []
	for r in rows:
		var parts: Array = []
		for c in cols:
			var v: int = cells[idx(c, r)]
			if v == VOID:
				parts.append(".")
			elif v == EMPTY:
				parts.append("_")
			else:
				var s: String = str(kind_of(v))
				s += ["", "h", "v", "p"][special_of(v)]
				if is_locked(v):
					s += "*"
				parts.append(s)
		out.append(" ".join(parts))
	return out


static func from_rows(row_texts: Array, concept_count: int, palette_kinds: Array, seed_value: int = 1, specials: bool = true) -> Board:
	var b := Board.new()
	b.rows = row_texts.size()
	var layout: Array = []
	var parsed: Array = []
	for rt in row_texts:
		var parts: PackedStringArray = String(rt).split(" ", false)
		parsed.append(parts)
		var line: String = ""
		for p in parts:
			if p == ".":
				line += "."
			elif p.ends_with("*"):
				line += "c"
			else:
				line += "#"
		layout.append(line)
	b.cols = (parsed[0] as PackedStringArray).size()
	var tokens_list: Array = []
	for i in concept_count:
		tokens_list.append("c%d" % i)
	tokens_list.append("filler-a")
	tokens_list.append("filler-b")
	b.config = BoardConfig.from_dict({"layout": layout, "specials": specials, "seed": seed_value}, tokens_list.slice(0, concept_count))
	b.tokens = b.config.tokens
	b.cells.resize(b.cols * b.rows)
	for r in b.rows:
		for c in b.cols:
			var p: String = (parsed[r] as PackedStringArray)[c]
			var v: int = VOID
			if p != ".":
				var locked: bool = p.ends_with("*")
				if locked:
					p = p.trim_suffix("*")
				var sp: int = 0
				if p.length() > 1:
					sp = "hvp".find(p[p.length() - 1]) + 1
					p = p.substr(0, p.length() - 1)
				v = make(int(p), sp, locked)
			b.cells[b.idx(c, r)] = v
	b.palette = PackedInt32Array(palette_kinds)
	b.rng = Mulberry32.new(seed_value)
	return b

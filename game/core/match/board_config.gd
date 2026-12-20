class_name BoardConfig
extends RefCounted
## Static description of one board (from `LevelDef.board`). Layout characters: '#' playable, '.' void, 'c' cloud.

var layout: Array = []
var cols: int = 0
var rows: int = 0
var max_concept_kinds: int = 3
var filler_kinds: int = 2
var specials: bool = true
var lucky_refill: bool = false
var seed_value: int = 0
## Concept ids in kind order followed by the two filler names.
var tokens: Array = []


static func from_dict(d: Dictionary, concept_ids: Array) -> BoardConfig:
	var c := BoardConfig.new()
	c.layout = Array(d.get("layout", []))
	c.rows = c.layout.size()
	c.cols = String(c.layout[0]).length() if c.rows > 0 else 0
	c.max_concept_kinds = int(d.get("maxConceptKinds", 3))
	c.specials = bool(d.get("specials", true))
	c.lucky_refill = bool(d.get("luckyRefill", false))
	c.seed_value = int(d.get("seed", 0))
	c.tokens = concept_ids.duplicate()
	c.tokens.append("filler-a")
	c.tokens.append("filler-b")
	return c


func cell_char(i: int) -> String:
	return String(layout[i / cols])[i % cols]


func is_playable(i: int) -> bool:
	return cell_char(i) != "."


func is_cloud(i: int) -> bool:
	return cell_char(i) == "c"

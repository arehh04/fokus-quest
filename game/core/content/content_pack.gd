class_name ContentPack
extends RefCounted
## The bundled content (game/data/content_pack.json): journeys, worlds, concepts, levels (ALL_LEVELS), companion catalog and
## banned prefixes. Read only. ContentValidator checks a pack before the game uses it.

const DEFAULT_PATH := "res://data/content_pack.json"

static var _default: ContentPack = null

var version: int = 0
var journeys: Array = []
var worlds: Array = []
var concepts: Array = []
var levels: Array = []
var companion: Dictionary = {}
var banned_prefixes: Array = []
var raw: Dictionary = {}

var _levels_by_id: Dictionary = {}
var _concepts_by_id: Dictionary = {}


## Builds a pack from normalized JSON. Missing keys give empty values; ContentValidator reports them.
static func from_dict(d: Dictionary) -> ContentPack:
	var p := ContentPack.new()
	p.raw = d
	p.version = int(d.get("version", 0)) if JsonUtil.is_int(d.get("version")) else 0
	p.journeys = d.get("journeys", []) if typeof(d.get("journeys")) == TYPE_ARRAY else []
	p.worlds = d.get("worlds", []) if typeof(d.get("worlds")) == TYPE_ARRAY else []
	p.concepts = d.get("concepts", []) if typeof(d.get("concepts")) == TYPE_ARRAY else []
	p.levels = d.get("levels", []) if typeof(d.get("levels")) == TYPE_ARRAY else []
	p.companion = d.get("companion", {}) if typeof(d.get("companion")) == TYPE_DICTIONARY else {}
	p.banned_prefixes = d.get("bannedPrefixes", []) if typeof(d.get("bannedPrefixes")) == TYPE_ARRAY else []
	for l in p.levels:
		if typeof(l) == TYPE_DICTIONARY and l.has("id"):
			p._levels_by_id[l["id"]] = l
	for c in p.concepts:
		if typeof(c) == TYPE_DICTIONARY and c.has("id"):
			p._concepts_by_id[c["id"]] = c
	return p


## Returns null when the file is missing or is not a JSON object.
static func load_file(path: String) -> ContentPack:
	var data: Variant = JsonUtil.load_file(path)
	if typeof(data) != TYPE_DICTIONARY:
		return null
	return from_dict(data)


## The bundled pack, loaded once. null when it cannot be read.
static func bundled() -> ContentPack:
	if _default == null:
		_default = load_file(DEFAULT_PATH)
	return _default


## Level dictionary, or an empty dictionary for an unknown id.
func level_by_id(id: String) -> Dictionary:
	return _levels_by_id.get(id, {})


func concept_by_id(id: String) -> Dictionary:
	return _concepts_by_id.get(id, {})


func world_by_id(id: String) -> Dictionary:
	for w in worlds:
		if w["id"] == id:
			return w
	return {}


func world_ids() -> Array:
	var ids: Array = []
	for w in worlds:
		ids.append(w["id"])
	return ids


## The five original levels (LEVELS in TypeScript): every level that is not a match-board level.
func legacy_level_ids() -> Array:
	var ids: Array = []
	for l in levels:
		if l.get("playType", "") != "match-board":
			ids.append(l["id"])
	return ids

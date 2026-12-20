class_name ContentValidator
extends RefCounted
## Checks external content before the game uses it (architecture 10). Every function returns an Array of plain issue strings;
## an empty array means the input is clean. The same rules run in TypeScript (zod) at export time.

const MAX_LINE_LENGTH: int = 100
const PENDING: String = "pending-review"
const ACTIVITY_TYPES: Array = ["quick-tap", "match-pair", "sort", "match-board"]
const COMPANION_EVENTS: Array = [
	"level_intro", "correct", "try_again", "streak", "adapted",
	"break_offer", "resume", "review_start", "level_complete", "world_reveal",
]
const ADAPTATION_KINDS: Array = ["simplify-choices", "offer-hint", "switch-activity", "offer-break", "gentle-nudge"]
const CONCEPT_TEXT_KEYS: Array = ["title", "prompt", "meaning", "text", "hint"]
const MAX_SEED: int = 2147483647


## True when the text holds a code point of an Arabic block (the same blocks as the database CHECK and the TypeScript check).
static func has_arabic(text: String) -> bool:
	for i in text.length():
		var c: int = text.unicode_at(i)
		if (c >= 0x0600 and c <= 0x06FF) or (c >= 0x0750 and c <= 0x077F) or (c >= 0x08A0 and c <= 0x08FF) \
				or (c >= 0xFB50 and c <= 0xFDFF) or (c >= 0xFE70 and c <= 0xFEFF):
			return true
	return false


static func has_digit(text: String) -> bool:
	for i in text.length():
		var c: int = text.unicode_at(i)
		if c >= 48 and c <= 57:
			return true
	return false


static func is_ascii_id(id: Variant) -> bool:
	if typeof(id) != TYPE_STRING or String(id).is_empty():
		return false
	var s: String = id
	for i in s.length():
		var c: int = s.unicode_at(i)
		if c < 33 or c > 126:
			return false
	return true


## Compiles `\b(?:prefix|prefix...)`, case-insensitive. Returns null when the list is empty.
static func banned_regex(prefixes: Array) -> RegEx:
	var parts: Array = []
	for p in prefixes:
		if typeof(p) == TYPE_STRING and not String(p).is_empty():
			parts.append(String(p).to_lower().replace(" ", "\\s+"))
	if parts.is_empty():
		return null
	var re := RegEx.new()
	if re.compile("(?i)\\b(?:" + "|".join(parts) + ")") != OK:
		return null
	return re


## Rules for one line of child-facing text that the game authors itself (NPC lines, names, replies).
static func validate_line(text: Variant, banned: Array, where: String = "line") -> Array:
	var issues: Array = []
	if typeof(text) != TYPE_STRING or String(text).strip_edges().is_empty():
		return ["%s: empty or not a string" % where]
	var s: String = text
	if s.length() > MAX_LINE_LENGTH:
		issues.append("%s: longer than %d characters" % [where, MAX_LINE_LENGTH])
	if has_digit(s):
		issues.append("%s: digit" % where)
	if has_arabic(s):
		issues.append("%s: arabic script" % where)
	var re: RegEx = banned_regex(banned)
	if re != null:
		var m: RegExMatch = re.search(s)
		if m != null:
			issues.append("%s: banned prefix \"%s\"" % [where, m.get_string().to_lower()])
	return issues


## NPC file: {reviewStatus: "pending-review", npcs: [{id, name, lines: [{key, text}], replies: [{key, text}]}]}.
static func validate_npcs(data: Variant, banned: Array) -> Array:
	var issues: Array = []
	if typeof(data) != TYPE_DICTIONARY:
		return ["npcs: not an object"]
	if data.get("reviewStatus") != PENDING:
		issues.append("npcs: reviewStatus must be %s" % PENDING)
	var npcs: Variant = data.get("npcs")
	if typeof(npcs) != TYPE_ARRAY or npcs.is_empty():
		issues.append("npcs: no NPCs")
		return issues
	var ids: Dictionary = {}
	var keys: Dictionary = {}
	for n in npcs:
		if typeof(n) != TYPE_DICTIONARY:
			issues.append("npcs: entry is not an object")
			continue
		var id: Variant = n.get("id")
		if not is_ascii_id(id):
			issues.append("npc %s: bad id" % str(id))
			continue
		if ids.has(id):
			issues.append("npc %s: duplicate id" % id)
		ids[id] = true
		issues.append_array(validate_line(n.get("name"), banned, "npc %s name" % id))
		for group in ["lines", "replies"]:
			var list: Variant = n.get(group)
			if typeof(list) != TYPE_ARRAY or (group == "lines" and list.is_empty()):
				issues.append("npc %s: %s missing" % [id, group])
				continue
			for l in list:
				if typeof(l) != TYPE_DICTIONARY or not is_ascii_id(l.get("key")):
					issues.append("npc %s: bad %s entry" % [id, group])
					continue
				var key: String = "%s/%s" % [id, l["key"]]
				if keys.has(key):
					issues.append("%s: duplicate key" % key)
				keys[key] = true
				issues.append_array(validate_line(l.get("text"), banned, key))
	return issues


## Layout rules: 5 to 9 rows, same length, 5 to 7 columns, characters # . c, and a straight run of four swappable cells.
static func validate_layout(layout: Variant) -> Array:
	var issues: Array = []
	if typeof(layout) != TYPE_ARRAY or layout.size() < 5 or layout.size() > 9:
		return ["layout: needs 5 to 9 rows"]
	var cols: int = -1
	for row in layout:
		if typeof(row) != TYPE_STRING:
			return ["layout: row is not a string"]
		var r: String = row
		if cols == -1:
			cols = r.length()
		if r.length() != cols:
			issues.append("layout: rows must have the same length")
			break
		if r.length() < 5 or r.length() > 7:
			issues.append("layout: needs 5 to 7 columns")
			break
		for i in r.length():
			if not "#.c".contains(r[i]):
				issues.append("layout: unknown character %s" % r[i])
				break
	if not issues.is_empty():
		return issues
	if not _has_four_window(layout):
		issues.append("layout: needs a straight run of four swappable cells")
	return issues


static func _has_four_window(layout: Array) -> bool:
	for r in layout.size():
		for c in String(layout[r]).length():
			var h: bool = true
			var v: bool = true
			for k in 4:
				if c + k >= String(layout[r]).length() or String(layout[r])[c + k] != "#":
					h = false
				if r + k >= layout.size() or String(layout[r + k])[c] != "#":
					v = false
			if h or v:
				return true
	return false


static func validate_board(board: Variant, where: String) -> Array:
	var issues: Array = []
	if typeof(board) != TYPE_DICTIONARY:
		return ["%s: board is not an object" % where]
	for k in board:
		if not ["layout", "maxConceptKinds", "fillerKinds", "specials", "seed"].has(k):
			issues.append("%s: unknown board field %s" % [where, k])
	issues.append_array(validate_layout(board.get("layout")))
	if not (JsonUtil.is_int(board.get("maxConceptKinds")) and (board["maxConceptKinds"] == 2 or board["maxConceptKinds"] == 3)):
		issues.append("%s: maxConceptKinds must be 2 or 3" % where)
	if not (JsonUtil.is_int(board.get("fillerKinds")) and board["fillerKinds"] == 2):
		issues.append("%s: fillerKinds must be 2" % where)
	if typeof(board.get("specials")) != TYPE_BOOL:
		issues.append("%s: specials must be a boolean" % where)
	if not (JsonUtil.is_int(board.get("seed")) and board["seed"] >= 0 and board["seed"] <= MAX_SEED):
		issues.append("%s: seed out of range" % where)
	return issues


static func _unique_ids(list: Array, label: String, issues: Array) -> Dictionary:
	var seen: Dictionary = {}
	for e in list:
		if typeof(e) != TYPE_DICTIONARY or not is_ascii_id(e.get("id")):
			issues.append("%s: entry without an ASCII id" % label)
			continue
		if seen.has(e["id"]):
			issues.append("%s %s: duplicate id" % [label, e["id"]])
		seen[e["id"]] = e
	return seen


static func _check_companion(companion: Dictionary, issues: Array) -> void:
	var lines: Variant = companion.get("lines")
	var adapted: Variant = companion.get("adapted")
	if typeof(lines) != TYPE_DICTIONARY or typeof(adapted) != TYPE_DICTIONARY:
		issues.append("companion: lines and adapted are required")
		return
	var seen: Dictionary = {}
	var groups: Array = []
	for e in COMPANION_EVENTS:
		groups.append(["lines.%s" % e, lines.get(e)])
	for k in ADAPTATION_KINDS:
		groups.append(["adapted.%s" % k, adapted.get(k)])
	for g in groups:
		if typeof(g[1]) != TYPE_ARRAY or g[1].is_empty():
			issues.append("companion %s: no lines" % g[0])
			continue
		for l in g[1]:
			if typeof(l) != TYPE_DICTIONARY or typeof(l.get("text")) != TYPE_STRING or typeof(l.get("key")) != TYPE_STRING:
				issues.append("companion %s: malformed line" % g[0])
				continue
			var text: String = l["text"]
			if seen.has(l["key"]):
				issues.append("companion %s: duplicate key" % l["key"])
			seen[l["key"]] = true
			if text.strip_edges().is_empty():
				issues.append("companion %s: empty text" % l["key"])
			if text.length() > MAX_LINE_LENGTH:
				issues.append("companion %s: longer than %d characters" % [l["key"], MAX_LINE_LENGTH])
			if has_digit(text):
				issues.append("companion %s: digit" % l["key"])
			if has_arabic(text):
				issues.append("companion %s: arabic script" % l["key"])


## Whole-pack check. A non-empty result is fatal at boot ("This build is damaged, please reinstall").
static func validate_pack(pack: ContentPack) -> Array:
	var issues: Array = []
	for key in ["version", "journeys", "worlds", "concepts", "levels", "companion", "bannedPrefixes"]:
		if not pack.raw.has(key):
			issues.append("pack: missing key %s" % key)
	if not issues.is_empty():
		return issues
	if pack.version <= 0:
		issues.append("pack: version must be a positive integer")
	if pack.banned_prefixes.is_empty():
		issues.append("pack: bannedPrefixes is empty")
	_unique_ids(pack.journeys, "journey", issues)
	var worlds: Dictionary = _unique_ids(pack.worlds, "world", issues)
	var concepts: Dictionary = _unique_ids(pack.concepts, "concept", issues)
	var levels: Dictionary = _unique_ids(pack.levels, "level", issues)

	for c in pack.concepts:
		if typeof(c) != TYPE_DICTIONARY:
			continue
		if c.get("reviewStatus") != PENDING:
			issues.append("concept %s: reviewStatus must be %s" % [c.get("id"), PENDING])
		if typeof(c.get("source")) != TYPE_DICTIONARY or String(c["source"].get("label", "")).is_empty():
			issues.append("concept %s: missing source metadata" % c.get("id"))
		for k in CONCEPT_TEXT_KEYS:
			if typeof(c.get(k)) != TYPE_STRING:
				issues.append("concept %s: %s missing" % [c.get("id"), k])
			elif has_arabic(c[k]):
				issues.append("concept %s: arabic script in %s" % [c.get("id"), k])

	for w in pack.worlds:
		if typeof(w) == TYPE_DICTIONARY and w.has("revealedBy") and not levels.has(w["revealedBy"]):
			issues.append("world %s: unknown revealedBy %s" % [w.get("id"), w["revealedBy"]])

	for l in pack.levels:
		if typeof(l) != TYPE_DICTIONARY:
			continue
		var id: String = str(l.get("id"))
		if not worlds.has(l.get("worldId")):
			issues.append("level %s: unknown worldId" % id)
		if not JsonUtil.is_int(l.get("order")) or l["order"] <= 0:
			issues.append("level %s: order must be a positive integer" % id)
		for k in ["title", "objective", "discoverTitle"]:
			if typeof(l.get(k)) != TYPE_STRING or String(l[k]).is_empty():
				issues.append("level %s: %s missing" % [id, k])
			elif has_arabic(l[k]):
				issues.append("level %s: arabic script in %s" % [id, k])
		if not ACTIVITY_TYPES.has(l.get("playType")):
			issues.append("level %s: unknown playType" % id)
		for k in ["discoverConceptIds", "playConceptIds"]:
			if typeof(l.get(k)) != TYPE_ARRAY or l[k].is_empty():
				issues.append("level %s: %s missing" % [id, k])
				continue
			for cid in l[k]:
				if not concepts.has(cid):
					issues.append("level %s: unknown concept id %s" % [id, str(cid)])
		if typeof(l.get("playConceptIds")) == TYPE_ARRAY:
			var n: int = l["playConceptIds"].size()
			if n < 2 or n > 6:
				issues.append("level %s: needs 2 to 6 play concepts" % id)
		if l.has("objectiveRule") and not Objectives.is_valid_rule(l["objectiveRule"]):
			issues.append("level %s: invalid objective rule" % id)
		if l.get("playType") == "match-board":
			if not l.has("board"):
				issues.append("level %s: match-board level without a board" % id)
			else:
				issues.append_array(validate_board(l["board"], "level %s" % id))
		elif l.has("board"):
			issues.append("level %s: board on a level that is not match-board" % id)

	_check_companion(pack.companion, issues)
	for p in pack.banned_prefixes:
		if typeof(p) != TYPE_STRING or String(p).is_empty():
			issues.append("pack: bannedPrefixes holds a bad entry")
			break
	return issues

class_name LegacyImport
extends RefCounted
## Port of sanitizeLegacyProgress, canonicalJson and the SHA-256 payload hash (architecture 5, trap 8).
## The accepted level ids are the five original levels only: a LocalStorage payload cannot hold others.

const MAX_XP: int = 1000000


## raw is already normalized JSON. level_ids: the five legacy level ids. world_ids: all world ids.
static func sanitize(raw: Variant, level_ids: Array, world_ids: Array) -> Dictionary:
	var out: Dictionary = {"xp": 0, "stars": {}, "completed": [], "revealed": []}
	if typeof(raw) != TYPE_DICTIONARY or raw.get("version") != 1:
		return out
	var xp: Variant = raw.get("xp")
	if JsonUtil.is_int(xp) and xp >= 0 and xp <= MAX_XP:
		out["xp"] = xp
	if typeof(raw.get("stars")) == TYPE_DICTIONARY:
		for id in raw["stars"]:
			var v: Variant = raw["stars"][id]
			if level_ids.has(id) and JsonUtil.is_int(v) and v >= 0 and v <= 3:
				out["stars"][id] = v
	out["completed"] = _known_sorted(raw.get("completed"), level_ids)
	out["revealed"] = _known_sorted(raw.get("revealed"), world_ids)
	return out


static func _known_sorted(v: Variant, known: Array) -> Array:
	var seen: Dictionary = {}
	if typeof(v) == TYPE_ARRAY:
		for x in v:
			if typeof(x) == TYPE_STRING and known.has(x):
				seen[x] = true
	var ids: Array = seen.keys()
	ids.sort()
	return ids


## JSON with sorted object keys and the same escapes and number text as JSON.stringify.
static func canonical_json(value: Variant) -> String:
	match typeof(value):
		TYPE_ARRAY:
			var parts: Array = []
			for x in value:
				parts.append(canonical_json(x))
			return "[" + ",".join(parts) + "]"
		TYPE_DICTIONARY:
			var keys: Array = value.keys()
			keys.sort()
			var parts: Array = []
			for k in keys:
				parts.append(_string(String(k)) + ":" + canonical_json(value[k]))
			return "{" + ",".join(parts) + "}"
		TYPE_STRING, TYPE_STRING_NAME:
			return _string(String(value))
		TYPE_BOOL:
			return "true" if value else "false"
		TYPE_NIL:
			return "null"
		TYPE_INT:
			return str(value)
		TYPE_FLOAT:
			return _number(value)
	return "null"


static func _number(f: float) -> String:
	if not is_finite(f):
		return "null"
	if f == floorf(f) and absf(f) < 1e21:
		if absf(f) <= JsonUtil.MAX_SAFE_INT:
			return str(int(f))
		return "%.0f" % f
	if f == floorf(f):
		return String.num_scientific(f)
	return str(f)


static func _string(s: String) -> String:
	var out: String = "\""
	for i in s.length():
		var c: int = s.unicode_at(i)
		match c:
			34: out += "\\\""
			92: out += "\\\\"
			8: out += "\\b"
			12: out += "\\f"
			10: out += "\\n"
			13: out += "\\r"
			9: out += "\\t"
			_:
				if c < 32:
					out += "\\u%04x" % c
				else:
					out += char(c)
	return out + "\""


## Lowercase hex SHA-256 of the UTF-8 canonical text.
static func payload_hash(payload: Dictionary) -> String:
	return canonical_json(payload).sha256_text()

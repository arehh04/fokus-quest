class_name JsonUtil
extends RefCounted
## JSON helpers. Godot parses every JSON number as a float, so data read from JSON goes through normalize().

const MAX_SAFE_INT: float = 9007199254740991.0


## Returns a deep copy where whole floats inside the safe integer range become ints (architecture 5, trap 5).
static func normalize(v: Variant) -> Variant:
	match typeof(v):
		TYPE_FLOAT:
			var f: float = v
			if is_finite(f) and f == floorf(f) and absf(f) <= MAX_SAFE_INT:
				return int(f)
			return f
		TYPE_ARRAY:
			var out: Array = []
			for x in v:
				out.append(normalize(x))
			return out
		TYPE_DICTIONARY:
			var d: Dictionary = {}
			for k in v:
				d[k] = normalize(v[k])
			return d
	return v


## Parses text and normalizes it. Returns null when the text is not valid JSON.
static func parse(text: String) -> Variant:
	var json := JSON.new()
	if json.parse(text) != OK:
		return null
	return normalize(json.data)


static func load_file(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		return null
	return parse(FileAccess.get_file_as_string(path))


static func is_int(v: Variant) -> bool:
	return typeof(v) == TYPE_INT


static func is_number(v: Variant) -> bool:
	return typeof(v) == TYPE_INT or typeof(v) == TYPE_FLOAT


static func is_string_array(v: Variant) -> bool:
	if typeof(v) != TYPE_ARRAY:
		return false
	for x in v:
		if typeof(x) != TYPE_STRING:
			return false
	return true

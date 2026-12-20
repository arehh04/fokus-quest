class_name Uuid
extends RefCounted
## UUID version 4 in the lowercase 8-4-4-4-12 form the server's z.uuid() accepts.


## Builds a v4 UUID from 16 bytes (version and variant bits are set here). Tests pass fixed bytes.
static func from_bytes(bytes: PackedByteArray) -> String:
	assert(bytes.size() == 16)
	var b := bytes.duplicate()
	b[6] = (b[6] & 0x0F) | 0x40
	b[8] = (b[8] & 0x3F) | 0x80
	var hex := b.hex_encode()
	return "%s-%s-%s-%s-%s" % [hex.substr(0, 8), hex.substr(8, 4), hex.substr(12, 4), hex.substr(16, 4), hex.substr(20, 12)]


## Random v4 UUID from the operating system's secure random source.
static func v4() -> String:
	var crypto := Crypto.new()
	return from_bytes(crypto.generate_random_bytes(16))


static func is_valid(text: Variant) -> bool:
	if typeof(text) != TYPE_STRING:
		return false
	var re := RegEx.new()
	re.compile("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}\\z")
	return re.search(text) != null

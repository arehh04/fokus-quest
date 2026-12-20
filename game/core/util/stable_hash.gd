class_name StableHash
extends RefCounted
## Port of stableHash in packages/shared (contentAgent.ts): h = (h * 31 + code) | 0 per step, then Math.abs.
## Input must be ASCII (the content validator guarantees ids are ASCII).


static func _wrap32(v: int) -> int:
	v = v & 0xFFFFFFFF
	if v >= 0x80000000:
		v -= 0x100000000
	return v


static func of(text: String) -> int:
	var h: int = 0
	for i in text.length():
		h = _wrap32(h * 31 + text.unicode_at(i))
	# Math.abs(-2147483648) is 2147483648 in JavaScript; 64-bit absi gives the same.
	return absi(h)

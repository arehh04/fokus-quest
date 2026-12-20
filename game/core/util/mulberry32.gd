class_name Mulberry32
extends RefCounted
## 32-bit seeded random stream (mulberry32). Same sequence on every platform.

var state: int = 0


func _init(seed_value: int = 0) -> void:
	state = seed_value & 0xFFFFFFFF


static func _imul(a: int, b: int) -> int:
	# Both operands are below 2^32, so the int64 product wraps and keeps the low 32 bits exact.
	return (a * b) & 0xFFFFFFFF


func next_u32() -> int:
	state = (state + 0x6D2B79F5) & 0xFFFFFFFF
	var t: int = state
	t = _imul(t ^ (t >> 15), t | 1)
	t = (t ^ ((t + _imul(t ^ (t >> 7), t | 61)) & 0xFFFFFFFF)) & 0xFFFFFFFF
	return (t ^ (t >> 14)) & 0xFFFFFFFF


## Uniform integer in [0, n). Rejection sampling avoids modulo bias.
func next_int(n: int) -> int:
	assert(n > 0)
	var limit: int = 4294967296 - (4294967296 % n)
	var v: int = next_u32()
	while v >= limit:
		v = next_u32()
	return v % n

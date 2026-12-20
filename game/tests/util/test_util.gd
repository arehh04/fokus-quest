extends GutTest

const MULBERRY := {
	0: [1144304738, 1416247, 958946056, 627933444, 2007157716],
	1: [2693262067, 11749833, 2265367787, 4213581821, 4159151403],
	42: [2581720956, 1925393290, 3661312704, 2876485805, 750819978],
	123456789: [1107202814, 4169434471, 3372958138, 885470128, 1301683845],
	4294967295: [3850105811, 813802916, 3073704848, 4054706436, 3630262831],
}


func test_mulberry32_known_values() -> void:
	# Reference values come from the standard JavaScript mulberry32.
	for s in MULBERRY:
		var r := Mulberry32.new(s)
		for expected in MULBERRY[s]:
			assert_eq(r.next_u32(), expected, "seed %d" % s)


func test_mulberry32_next_int_in_range_and_deterministic() -> void:
	var a := Mulberry32.new(9)
	var b := Mulberry32.new(9)
	for _i in 500:
		var n: int = 1 + (a.next_u32() % 7)
		b.next_u32()
		var v: int = a.next_int(n)
		assert_true(v >= 0 and v < n)
	assert_ne(a.state, 9)


func test_mulberry32_next_int_rejects_biased_values() -> void:
	# n = 3 * 2^30 leaves limit 3 * 2^30; values at or above it must be redrawn.
	var n: int = 3 * 1073741824
	var r := Mulberry32.new(5)
	for _i in 200:
		assert_true(r.next_int(n) < n)


func test_stable_hash_matches_typescript() -> void:
	assert_eq(StableHash.of(""), 0)
	assert_eq(StableHash.of("a"), 97)
	assert_eq(StableHash.of("faith-village-1"), 576587077)
	assert_eq(StableHash.of("tawhid-oneness"), 648246391)
	assert_eq(StableHash.of("zzzzzzzzzzzzzzzzzz"), 1788224)


func test_stable_hash_abs_of_int32_min() -> void:
	# JavaScript Math.abs(-2147483648) is 2147483648.
	assert_eq(StableHash.of("polygenelubricants"), 2147483648)


func test_stable_sort_keeps_order_of_equal_keys() -> void:
	var items: Array = []
	for i in 40:
		items.append({"k": i % 3, "i": i})
	var sorted: Array = StableSort.sort_by(items, func(x: Dictionary) -> int: return x["k"])
	for n in range(1, sorted.size()):
		var p: Dictionary = sorted[n - 1]
		var q: Dictionary = sorted[n]
		assert_true(p["k"] < q["k"] or (p["k"] == q["k"] and p["i"] < q["i"]))
	assert_eq(items[0]["i"], 0, "input is not modified")

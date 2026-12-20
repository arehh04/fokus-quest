extends GutTest
## NFR-1 evidence: one 7x7 turn. The target is 16 ms; slow CI only has to stay under 100 ms.


func test_turn_resolves_quickly_on_7x7() -> void:
	var cfg := MatchHelpers.full_config(7, 7, MatchHelpers.CONCEPTS)
	var cc := ClueController.start(cfg, MatchHelpers.CONCEPTS, ["c0", "c1", "c2", "c3", "c0", "c1", "c2", "c3"], 3, 2)
	var worst: float = 0.0
	var total: float = 0.0
	var n: int = 0
	for _i in 8:
		if cc.index >= cc.clue_ids.size():
			break
		var m: Variant = HintFinder.first_target_move(cc.board, cc.target_kind())
		var t0: int = Time.get_ticks_usec()
		var res := Resolver.resolve(cc.board, m["a"], m["b"], cc.target_kind())
		cc.apply(res)
		var ms: float = (Time.get_ticks_usec() - t0) / 1000.0
		worst = maxf(worst, ms)
		total += ms
		n += 1
	gut.p("7x7 turn (resolve + apply): mean %.2f ms, worst %.2f ms over %d turns" % [total / maxi(n, 1), worst, n])
	assert_gt(n, 0)
	assert_lt(worst, 100.0)

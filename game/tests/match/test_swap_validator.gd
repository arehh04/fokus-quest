extends GutTest
## AC-8 (validation half) and the canonical pair normalisation.


func test_swap_cases() -> void:
	for case in MatchHelpers.load_json("swap_cases.json"):
		var board := MatchHelpers.board_from(case["rows"])
		var before: String = board.to_json()
		var v: Dictionary = SwapValidator.validate(board, MatchHelpers.vec(case["a"]), MatchHelpers.vec(case["b"]))
		assert_eq(v["valid"], case["valid"], case["name"])
		assert_eq(v["reason"], case["reason"], case["name"])
		assert_eq(board.to_json(), before, case["name"] + ": validate must not change the board")


func test_pair_is_normalised_lower_index_first() -> void:
	for case in MatchHelpers.load_json("swap_cases.json"):
		if case["name"] != "valid_horizontal":
			continue
		var board := MatchHelpers.board_from(case["rows"])
		var ab: Dictionary = SwapValidator.validate(board, Vector2i(2, 0), Vector2i(3, 0))
		var ba: Dictionary = SwapValidator.validate(board, Vector2i(3, 0), Vector2i(2, 0))
		assert_eq(ab, ba)
		assert_eq(ab["a"], 2)
		assert_eq(ab["b"], 3)

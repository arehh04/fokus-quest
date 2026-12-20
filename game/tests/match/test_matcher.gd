extends GutTest
## AC-9: groups on fixed fixture boards.


func test_matcher_fixture_table() -> void:
	for case in MatchHelpers.load_json("matcher_cases.json"):
		var board := MatchHelpers.board_from(case["rows"])
		var groups: Array = Matcher.find(board)
		var got: Array = []
		for g in groups:
			got.append(g.to_dict())
		var expected: Array = case["expect"]
		assert_eq(got.size(), expected.size(), case["name"] + ": group count")
		for i in mini(got.size(), expected.size()):
			assert_eq(got[i]["kind"], int(expected[i]["kind"]), case["name"] + ": kind")
			assert_eq(got[i]["cells"].map(func(c): return int(c)), expected[i]["cells"].map(func(c): return int(c)), case["name"] + ": cells")
			assert_eq(got[i]["shape"], expected[i]["shape"], case["name"] + ": shape")
			assert_eq(got[i]["orientation"], expected[i]["orientation"], case["name"] + ": orientation")


func test_shared_cell_of_l_shape() -> void:
	var cases: Array = MatchHelpers.load_json("matcher_cases.json")
	for case in cases:
		if case["name"] == "l_shape":
			var g: MatchGroup = Matcher.find(MatchHelpers.board_from(case["rows"]))[0]
			assert_eq(g.shared, 20)

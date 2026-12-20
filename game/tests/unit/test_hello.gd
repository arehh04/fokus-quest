extends GutTest

func test_arithmetic_runs_in_gut() -> void:
	assert_eq(1 + 1, 2)

func test_main_scene_loads() -> void:
	var scene: PackedScene = load("res://scenes/shell/main.tscn")
	assert_not_null(scene)

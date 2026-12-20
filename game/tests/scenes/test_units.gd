extends GutTest
## AC-31: Units.dp(48) is at least 48 virtual pixels and matches the expected value in each of the four environments.

func after_each() -> void:
	Units.probe = Callable()


func _dp48(env: Dictionary) -> float:
	Units.probe = func() -> Dictionary: return env
	return Units.dp(48.0)


func test_web_desktop_1920x1080_ratio_1() -> void:
	var v: float = _dp48({"web": true, "win": Vector2(1920, 1080), "dpi": 96, "dpr": 1.0})
	assert_between(v, 48.0, 80.0)


func test_web_phone_360x800_css_ratio_3() -> void:
	var v: float = _dp48({"web": true, "win": Vector2(1080, 2400), "dpi": 96, "dpr": 3.0})
	assert_almost_eq(v, 171.0, 2.0)


func test_native_1080x2400_at_420_dpi() -> void:
	var v: float = _dp48({"web": false, "win": Vector2(1080, 2400), "dpi": 420, "dpr": 1.0})
	assert_almost_eq(v, 48.0 * (420.0 / 160.0) / 0.84375, 0.5)
	assert_gte(v, 48.0)


func test_desktop_1280x720() -> void:
	var v: float = _dp48({"web": false, "win": Vector2(1280, 720), "dpi": 96, "dpr": 1.0})
	assert_eq(v, 48.0)


func test_dp_is_never_below_the_argument() -> void:
	for env in [
		{"web": true, "win": Vector2(3840, 2160), "dpi": 96, "dpr": 1.0},
		{"web": false, "win": Vector2(2560, 1440), "dpi": 72, "dpr": 1.0},
		{"web": false, "win": Vector2(0, 0), "dpi": 0, "dpr": 1.0},
	]:
		assert_gte(_dp48(env), 48.0)

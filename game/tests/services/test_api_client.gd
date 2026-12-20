extends GutTest
## ApiClient: URL rules and the transport seam. HTTPRequest itself is exercised by the web acceptance run.


func test_base_url_rules() -> void:
	assert_true(ApiClient.is_acceptable_base_url("", false), "empty means same origin")
	assert_true(ApiClient.is_acceptable_base_url("https://quest.example.org", false))
	assert_false(ApiClient.is_acceptable_base_url("http://quest.example.org", true))
	assert_true(ApiClient.is_acceptable_base_url("http://localhost:8090", true))
	assert_true(ApiClient.is_acceptable_base_url("http://127.0.0.1:3000", true))
	assert_true(ApiClient.is_acceptable_base_url("http://10.0.2.2:3000", true))
	assert_false(ApiClient.is_acceptable_base_url("http://localhost:8090", false), "cleartext only in debug builds")
	assert_false(ApiClient.is_acceptable_base_url("ftp://localhost", true))
	assert_false(ApiClient.is_acceptable_base_url("localhost:8090", true))
	assert_false(ApiClient.is_acceptable_base_url("http://localhost.evil.example", true))


func test_resolve_prefers_env_then_config_then_default() -> void:
	assert_eq(ApiClient.resolve_base_url("https://a.example/", "https://b.example", "https://d.example", false), "https://a.example")
	assert_eq(ApiClient.resolve_base_url("", "https://b.example", "https://d.example", false), "https://b.example")
	assert_eq(ApiClient.resolve_base_url("", "", "https://d.example", false), "https://d.example")
	assert_eq(ApiClient.resolve_base_url("http://evil.example", "", "https://d.example", false), "https://d.example")
	assert_push_warning_count(1)


func test_transport_seam_and_url_building() -> void:
	var api: ApiClient = autofree(ApiClient.new())
	api.base_url = "https://q.example/"
	var seen: Array = []
	api.transport = func(method: int, url: String, body: String, t: float) -> ApiResult:
		seen.append([method, url, body, t])
		return ApiResult.make(true, 200, {"ok": true})
	var res: ApiResult = await api.post("/api/v1/x", {"a": 1}, 2.5)
	assert_true(res.ok)
	assert_eq(seen[0], [HTTPClient.METHOD_POST, "https://q.example/api/v1/x", "{\"a\":1}", 2.5])
	await api.get_json("/api/v1/y")
	assert_eq(seen[1][0], HTTPClient.METHOD_GET)
	assert_eq(seen[1][3], ApiClient.DEFAULT_TIMEOUT_S)


## Regression (debug-log D-1): on web the base URL is empty and HTTPRequest failed with "Error parsing URL: '/api/v1/players'".
func test_empty_base_url_on_web_uses_the_page_origin() -> void:
	var api: ApiClient = autofree(ApiClient.new())
	api.web_origin = "http://localhost:8090"
	var seen: Array = []
	api.transport = func(_m: int, url: String, _b: String, _t: float) -> ApiResult:
		seen.append(url)
		return ApiResult.make(true, 200, {})
	await api.post("/api/v1/players", {})
	assert_eq(seen[0], "http://localhost:8090/api/v1/players")
	api.base_url = "https://q.example"
	await api.post("/api/v1/players", {})
	assert_eq(seen[1], "https://q.example/api/v1/players", "a configured base URL wins")


## Regression (debug-log D-2): gzip responses were decoded twice in the browser and the sync never acknowledged.
func test_requests_do_not_decode_gzip_a_second_time() -> void:
	var api: ApiClient = autofree(ApiClient.new())
	var req: HTTPRequest = api.make_request(3.0)
	autofree(req)
	assert_false(req.accept_gzip)
	assert_eq(req.timeout, 3.0)


func test_a_bad_transport_result_is_a_failure_not_an_error() -> void:
	var api: ApiClient = autofree(ApiClient.new())
	api.transport = func(_m: int, _u: String, _b: String, _t: float) -> Variant: return "nonsense"
	var res: ApiResult = await api.post("/x", {})
	assert_false(res.ok)


func test_error_code_comes_from_the_error_body() -> void:
	assert_eq(ApiResult.failure("x", 400, {"error": {"code": "VALIDATION_ERROR"}}).error_code(), "VALIDATION_ERROR")
	assert_eq(ApiResult.failure("x", 502).error_code(), "HTTP_502")


func test_settings_validation_and_device_motion() -> void:
	var s: Settings = autofree(Settings.new())
	var changes: Array = []
	s.changed.connect(func(k: String) -> void: changes.append(k))
	assert_false(s.set_value("avatar", 4))
	assert_false(s.set_value("sound", "yes"))
	assert_false(s.set_value("textSize", "huge"))
	assert_false(s.set_value("nope", 1))
	assert_true(s.set_value("avatar", 3))
	assert_eq(changes, ["avatar"])
	assert_true(s.effective_reduced_motion(true), "null follows the device")
	s.set_value("reducedMotion", false)
	assert_false(s.effective_reduced_motion(true), "an explicit choice wins")
	s.load_from({"reducedMotion": null, "sound": true, "avatar": 1}, {"textSize": "large"})
	assert_eq([s.sound, s.avatar, s.text_size, s.reduced_motion], [true, 1, "large", null])

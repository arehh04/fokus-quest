class_name ApiClient
extends Node
## One HTTPRequest per call, with a timeout. JSON in and out. Returns ApiResult and never throws.
## `transport` is the seam for tests: Callable(method: int, url: String, body_text: String, timeout_s: float) -> ApiResult
## (it may be a coroutine). The default transport uses HTTPRequest.

const DEFAULT_TIMEOUT_S: float = 10.0
const LOCAL_HOSTS: Array = ["localhost", "127.0.0.1", "10.0.2.2"]

var base_url: String = ""
## Web only: the page origin. Used when base_url is empty, because HTTPRequest rejects a relative URL.
var web_origin: String = ""
var timeout_s: float = DEFAULT_TIMEOUT_S
var transport: Callable = Callable()


## Accepted base URLs (architecture 7): https always; http only for localhost, 127.0.0.1 and 10.0.2.2 in debug builds.
## An empty URL means same origin (web).
static func is_acceptable_base_url(url: String, debug_build: bool) -> bool:
	if url.is_empty():
		return true
	var re := RegEx.new()
	re.compile("^(https?)://([^/:?#]+)(?::\\d+)?(?:/.*)?$")
	var m: RegExMatch = re.search(url)
	if m == null:
		return false
	if m.get_string(1) == "https":
		return true
	return debug_build and LOCAL_HOSTS.has(m.get_string(2).to_lower())


## Picks the base URL: environment value, then config value, then the default. Unacceptable values fall back with a warning.
static func resolve_base_url(env_value: String, cfg_value: String, default_url: String, debug_build: bool) -> String:
	for candidate in [env_value, cfg_value]:
		if candidate.is_empty():
			continue
		if is_acceptable_base_url(candidate, debug_build):
			return candidate.trim_suffix("/")
		push_warning("API base URL ignored: scheme or host not accepted")
	return default_url


func post(path: String, body: Variant, timeout_override_s: float = -1.0) -> ApiResult:
	return await _send(HTTPClient.METHOD_POST, path, JSON.stringify(body), timeout_override_s)


func get_json(path: String, timeout_override_s: float = -1.0) -> ApiResult:
	return await _send(HTTPClient.METHOD_GET, path, "", timeout_override_s)


func _send(method: int, path: String, body_text: String, timeout_override_s: float) -> ApiResult:
	var url: String = (base_url if not base_url.is_empty() else web_origin).trim_suffix("/") + path
	var t: float = timeout_s if timeout_override_s <= 0.0 else timeout_override_s
	var result: Variant
	if transport.is_valid():
		result = await transport.call(method, url, body_text, t)
	else:
		result = await _http_transport(method, url, body_text, t)
	if result is ApiResult:
		return result
	return ApiResult.failure("bad transport result")


## The browser decodes gzip itself. With accept_gzip on, Godot decodes a second time on web and logs a StreamPeerGzip error.
func make_request(t: float) -> HTTPRequest:
	var req := HTTPRequest.new()
	req.timeout = t
	req.accept_gzip = false
	return req


func _http_transport(method: int, url: String, body_text: String, t: float) -> ApiResult:
	# Native builds have no origin to resolve a relative path against; without a configured server the game plays offline.
	if not OS.has_feature("web") and not url.begins_with("http"):
		return ApiResult.failure("no server configured")
	var req: HTTPRequest = make_request(t)
	add_child(req)
	var headers: PackedStringArray = ["Accept: application/json"]
	if method == HTTPClient.METHOD_POST:
		headers.append("Content-Type: application/json")
	var err: int = req.request(url, headers, method, body_text)
	if err != OK:
		req.queue_free()
		return ApiResult.failure("request not started (%d)" % err)
	var done: Array = await req.request_completed
	req.queue_free()
	var outcome: int = done[0]
	var code: int = done[1]
	if outcome != HTTPRequest.RESULT_SUCCESS:
		return ApiResult.failure("network error (%d)" % outcome)
	var raw: PackedByteArray = done[3]
	var parsed: Variant = JsonUtil.parse(raw.get_string_from_utf8()) if raw.size() > 0 else null
	return ApiResult.make(code >= 200 and code < 300, code, parsed, "" if code < 400 else "HTTP %d" % code)

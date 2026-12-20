class_name FakeServer
extends RefCounted
## In-memory stand-in for the API, plugged into ApiClient.transport. Mirrors the server rules the client depends on:
## events are keyed by eventId (re-sends change nothing), and settings_changed payloads are strict.

const SETTINGS_KEYS: Array = ["reducedMotion", "sound", "avatar"]

var calls: Array = []
var stored: Dictionary = {}
var invalid_settings_events: int = 0
var player_id: String = "11111111-1111-4111-8111-111111111111"
## Scripted failures, consumed in order by POST /sync: an ApiResult is returned as is. Null entries mean "behave normally".
var scripted: Array = []
## When set, called as (path, body) -> ApiResult or null (null falls through to the normal behaviour).
var override: Callable = Callable()
var xp_total: int = 0


func transport(method: int, url: String, body_text: String, timeout_s: float) -> ApiResult:
	var body: Variant = JsonUtil.parse(body_text) if not body_text.is_empty() else null
	calls.append({"method": method, "url": url, "body": body, "timeout": timeout_s})
	if override.is_valid():
		var o: Variant = override.call(url, body)
		if o != null:
			return o
	if url.ends_with("/api/v1/players"):
		return ApiResult.make(true, 201, {"playerId": player_id})
	if url.ends_with("/api/v1/sync"):
		if not scripted.is_empty():
			var next: Variant = scripted.pop_front()
			if next != null:
				return next
		return _sync(body)
	return ApiResult.failure("not found", 404, {"error": {"code": "NOT_FOUND", "message": "Not found"}})


func _sync(body: Dictionary) -> ApiResult:
	var acked: Array = []
	for e in body["events"]:
		if e["type"] == "settings_changed":
			for k in e["payload"].get("settings", {}):
				if not SETTINGS_KEYS.has(k):
					invalid_settings_events += 1
		stored[e["eventId"]] = e
		acked.append(e["eventId"])
	return ApiResult.make(true, 200, {
		"acknowledged": acked, "rejected": [],
		"progress": {"playerId": body["playerId"], "asOfSeq": stored.size(), "xpTotal": xp_total, "levels": [], "worlds": []},
	})


func count_calls(suffix: String) -> int:
	var n: int = 0
	for c in calls:
		if String(c["url"]).ends_with(suffix):
			n += 1
	return n

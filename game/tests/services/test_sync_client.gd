extends GutTest
## AC-5, AC-32 and the sync rules of architecture 7 with a fake transport.

var server: FakeServer
var api: ApiClient
var log: EventLog
var sync: SyncClient
var clock_ms: int = 1700000000000


func before_each() -> void:
	server = FakeServer.new()
	api = autofree(ApiClient.new())
	api.transport = server.transport
	log = autofree(EventLog.new())
	log.clock = func() -> int: return clock_ms
	sync = autofree(SyncClient.new())
	sync.api = api
	sync.events = log


func _emit(n: int) -> void:
	for i in n:
		log.emit("break_ended", {})


func test_sync_sends_events_and_clears_the_queue() -> void:
	_emit(3)
	var snapshots: Array = []
	sync.snapshot_received.connect(func(s: Dictionary) -> void: snapshots.append(s))
	await sync.sync_now()
	assert_eq(log.queue.size(), 0)
	assert_eq(server.stored.size(), 3)
	assert_eq(server.count_calls("/api/v1/players"), 1, "player created once")
	assert_eq(sync.state()["status"], "saved_server")
	assert_eq(snapshots.size(), 1)
	assert_eq(server.calls[1]["body"]["playerId"], server.player_id)
	assert_eq(sync.failures, 0)


func test_player_id_is_reused() -> void:
	_emit(1)
	await sync.sync_now()
	_emit(1)
	await sync.sync_now()
	assert_eq(server.count_calls("/api/v1/players"), 1)
	assert_eq(sync.player_id, server.player_id)


# AC-5
func test_sending_the_same_batch_twice_changes_nothing() -> void:
	_emit(4)
	var first_ids: Array = []
	for e in log.queue:
		first_ids.append(e["eventId"])
	# The first answer never arrives, so the client must keep the events and send the same ones again.
	server.scripted = [ApiResult.failure("network error (2)")]
	await sync.sync_now()
	assert_eq(log.queue.size(), 4, "nothing leaves the queue without an acknowledgement")
	assert_eq(sync.state()["status"], "saved_local")
	var again: Array = []
	for e in log.peek(200):
		again.append(e["eventId"])
	assert_eq(again, first_ids, "the re-send uses the same event ids")
	await sync.sync_now()
	assert_eq(log.queue.size(), 0)
	assert_eq(server.stored.size(), 4, "the server holds each event once")
	# A duplicate batch is acknowledged again without changing what is stored.
	var batch: Array = server.stored.values()
	var before: int = server.stored.size()
	var res: ApiResult = await api.post("/api/v1/sync", {"playerId": server.player_id, "events": batch})
	assert_true(res.ok)
	assert_eq(server.stored.size(), before)


func test_backoff_doubles_and_resets() -> void:
	_emit(1)
	server.scripted = [ApiResult.failure("x", 500), ApiResult.failure("x", 503)]
	await sync.sync_now()
	assert_eq(sync.scheduled_ms, SyncRules.backoff_delay_ms(1))
	assert_eq(sync.scheduled_ms, 2000)
	await sync.sync_now()
	assert_eq(sync.scheduled_ms, 4000)
	assert_eq(sync.failures, 2)
	await sync.sync_now()
	assert_eq(sync.failures, 0, "success resets the backoff")
	assert_eq(log.queue.size(), 0)


func test_permanent_4xx_marks_events_rejected() -> void:
	_emit(2)
	server.scripted = [ApiResult.failure("x", 400, {"error": {"code": "VALIDATION_ERROR", "message": "bad"}})]
	await sync.sync_now()
	assert_eq(log.queue.size(), 0)
	assert_eq(log.rejected.size(), 2)
	assert_eq(log.rejected[0]["code"], "VALIDATION_ERROR")
	assert_eq(sync.state()["status"], "rejected")
	assert_eq(SyncRules.STATUS_TEXT[sync.state()["status"]], "Some progress could not be synced")


func test_404_408_429_and_5xx_are_transient() -> void:
	for status in [404, 408, 429, 500]:
		var s := FakeServer.new()
		var a: ApiClient = autofree(ApiClient.new())
		a.transport = s.transport
		var l: EventLog = autofree(EventLog.new())
		l.emit("break_ended", {})
		var c: SyncClient = autofree(SyncClient.new())
		c.api = a
		c.events = l
		s.scripted = [ApiResult.failure("x", status)]
		await c.sync_now()
		assert_eq(l.queue.size(), 1, "status %d keeps the queue" % status)
		assert_eq(l.rejected.size(), 0)


func test_malformed_response_is_a_failed_attempt() -> void:
	_emit(1)
	server.scripted = [ApiResult.make(true, 200, {"acknowledged": "nope"})]
	await sync.sync_now()
	assert_eq(log.queue.size(), 1)
	assert_eq(sync.failures, 1)


func test_answer_that_settles_nothing_is_a_failure() -> void:
	_emit(1)
	server.scripted = [ApiResult.make(true, 200, {"acknowledged": [], "rejected": [], "progress": {"playerId": "p", "asOfSeq": 1, "xpTotal": 0}})]
	await sync.sync_now()
	assert_eq(log.queue.size(), 1)
	assert_eq(sync.failures, 1)


func test_player_creation_failure_retries_later() -> void:
	_emit(1)
	server.override = func(url: String, _b: Variant) -> Variant:
		return ApiResult.failure("down") if url.ends_with("/players") else null
	await sync.sync_now()
	assert_eq(sync.player_id, "")
	assert_eq(log.queue.size(), 1, "events are kept without a player id")
	server.override = Callable()
	await sync.sync_now()
	assert_eq(log.queue.size(), 0)


func test_batches_hold_at_most_200_events() -> void:
	_emit(450)
	await sync.sync_now()
	var sizes: Array = []
	for c in server.calls:
		if String(c["url"]).ends_with("/sync"):
			sizes.append(c["body"]["events"].size())
	assert_eq(sizes, [200, 200, 50])
	assert_eq(log.queue.size(), 0)


func test_rejected_event_in_a_batch_is_not_resent() -> void:
	_emit(2)
	var ids: Array = [log.queue[0]["eventId"], log.queue[1]["eventId"]]
	server.scripted = [ApiResult.make(true, 200, {
		"acknowledged": [ids[0]], "rejected": [{"eventId": ids[1], "code": "invalid_event"}],
		"progress": {"playerId": "p", "asOfSeq": 1, "xpTotal": 0},
	})]
	await sync.sync_now()
	assert_eq(log.queue.size(), 0)
	assert_eq(log.rejected.size(), 1)


func test_concurrent_calls_share_one_attempt() -> void:
	_emit(2)
	sync.sync_now()
	await sync.sync_now()
	assert_eq(server.count_calls("/api/v1/sync"), 1)


# AC-32
func test_text_size_never_appears_in_a_settings_event() -> void:
	var settings: Settings = autofree(Settings.new())
	assert_true(settings.set_value("textSize", "large"))
	assert_eq(settings.event_payload("textSize"), {}, "no event payload for a local-only key")
	for key in ["reducedMotion", "sound", "avatar"]:
		var value: Variant = {"reducedMotion": true, "sound": true, "avatar": 2}[key]
		assert_true(settings.set_value(key, value))
		var payload: Dictionary = settings.event_payload(key)
		assert_eq(payload, {"settings": {key: value}})
		log.emit("settings_changed", payload)
	await sync.sync_now()
	assert_eq(server.invalid_settings_events, 0)
	assert_eq(log.rejected.size(), 0, "a sync after a text-size change is not rejected")
	assert_eq(log.queue.size(), 0)
	for e in server.stored.values():
		assert_false(JSON.stringify(e).contains("textSize"))

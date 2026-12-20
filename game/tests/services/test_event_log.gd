extends GutTest
## EventLog ordering, ids and limits (architecture 7).


func _log() -> EventLog:
	var l: EventLog = autofree(EventLog.new())
	var t: Array = [1700000000123]
	l.clock = func() -> int:
		t[0] += 1000
		return t[0]
	return l


func test_events_have_the_wire_shape() -> void:
	var l: EventLog = _log()
	var e: Dictionary = l.emit("attempt_started", {"attemptId": Uuid.v4(), "levelId": "faith-village-1", "catalogVersion": 1})
	assert_eq(e.keys().size(), 6)
	assert_true(Uuid.is_valid(e["eventId"]))
	assert_true(Uuid.is_valid(e["sessionId"]))
	assert_eq(e["clientAt"], "2023-11-14T22:13:21.123Z")
	assert_eq(e["seq"], 0)
	assert_eq(e["type"], "attempt_started")
	assert_false(e.has("playerId"), "the player id is added on send")


func test_order_seq_and_ids_are_unique_and_monotonic() -> void:
	var l: EventLog = _log()
	var ids: Dictionary = {}
	for i in 50:
		var e: Dictionary = l.emit("break_ended", {})
		assert_eq(e["seq"], i)
		ids[e["eventId"]] = true
	assert_eq(ids.size(), 50)
	var seqs: Array = []
	for e in l.queue:
		seqs.append(e["seq"])
	var sorted: Array = seqs.duplicate()
	sorted.sort()
	assert_eq(seqs, sorted)
	assert_eq(l.session_id, l.queue[0]["sessionId"])


func test_queued_signal_and_ack_reject() -> void:
	var l: EventLog = _log()
	var seen: Array = []
	l.queued.connect(func(e: Dictionary) -> void: seen.append(e["seq"]))
	var a: Dictionary = l.emit("break_ended", {})
	var b: Dictionary = l.emit("break_ended", {})
	var c: Dictionary = l.emit("break_ended", {})
	assert_eq(seen, [0, 1, 2])
	l.ack([a["eventId"]])
	l.reject([{"eventId": b["eventId"], "code": "X"}])
	assert_eq(l.queue.size(), 1)
	assert_eq(l.queue[0]["eventId"], c["eventId"])
	assert_eq(l.counts(), {"queued": 1, "rejected": 1})


func test_restore_never_reuses_a_sequence_number() -> void:
	var l: EventLog = _log()
	var first: Dictionary = l.emit("break_ended", {})
	var r: EventLog = _log()
	r.restore([first], 0, [])
	assert_eq(r.emit("break_ended", {})["seq"], 1)
	var s: EventLog = _log()
	s.restore([], 9, [])
	assert_eq(s.emit("break_ended", {})["seq"], 9)


func test_queue_is_capped_at_5000_and_drops_the_oldest() -> void:
	var l: EventLog = _log()
	for i in 5003:
		l.emit("break_ended", {})
	assert_eq(l.queue.size(), 5000)
	assert_eq(l.queue[0]["seq"], 3)


func test_uuid_and_iso8601_helpers() -> void:
	assert_true(Uuid.is_valid(Uuid.v4()))
	var fixed: String = Uuid.from_bytes(PackedByteArray([0, 1, 2, 3, 4, 5, 255, 7, 255, 9, 10, 11, 12, 13, 14, 15]))
	assert_eq(fixed, "00010203-0405-4f07-bf09-0a0b0c0d0e0f")
	assert_false(Uuid.is_valid("not-a-uuid"))
	assert_false(Uuid.is_valid(5))
	assert_eq(Iso8601.from_unix_ms(0), "1970-01-01T00:00:00.000Z")
	assert_eq(Iso8601.from_unix_ms(1700000000123), "2023-11-14T22:13:20.123Z")
	assert_eq(Iso8601.to_unix_ms("2023-11-14T22:13:20.123Z"), 1700000000123)
	assert_eq(Iso8601.to_unix_ms("2023-11-14T22:13:20Z"), 1700000000000)
	assert_eq(Iso8601.to_unix_ms("yesterday"), -1)

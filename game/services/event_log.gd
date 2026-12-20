class_name EventLog
extends Node
## Builds events (UUID v4 eventId, per-player seq, clientAt in UTC ISO 8601 with Z, the session id) and holds the queue.
## The queue stores raw events; the player id is added on send. Ids are never reused: a re-send keeps the same eventId.

signal queued(event: Dictionary)

var session_id: String = ""
var seq: int = 0
var queue: Array = []
## [{eventId, code}] events the server refused for good.
var rejected: Array = []
## Seams for tests. clock: Callable() -> int unix milliseconds. ids: Callable() -> String.
var clock: Callable = func() -> int: return int(Time.get_unix_time_from_system() * 1000.0)
var ids: Callable = Uuid.v4


func _init() -> void:
	session_id = Uuid.v4()


## Appends an event of `type` and returns it. payload is the wire payload; board score never goes in here.
func emit(type: String, payload: Dictionary) -> Dictionary:
	var event: Dictionary = {
		"eventId": ids.call(), "seq": seq, "clientAt": Iso8601.from_unix_ms(clock.call()),
		"sessionId": session_id, "type": type, "payload": payload,
	}
	seq += 1
	queue.append(event)
	if queue.size() > SyncRules.MAX_QUEUE:
		push_warning("event queue over the cap, dropping the oldest event")
		queue.pop_front()
	queued.emit(event)
	return event


func restore(events: Array, next_seq: int, rejected_list: Array) -> void:
	queue = events
	rejected = rejected_list
	var highest: int = -1
	for e in events:
		highest = maxi(highest, int(e["seq"]))
	seq = maxi(next_seq, highest + 1)


## The oldest `count` events, in order. They stay queued until acknowledged.
func peek(count: int) -> Array:
	return queue.slice(0, count)


func ack(event_ids: Array) -> void:
	var gone: Dictionary = {}
	for id in event_ids:
		gone[id] = true
	queue = queue.filter(func(e: Dictionary) -> bool: return not gone.has(e["eventId"]))


## Takes events out of the queue for good. entries: [{eventId, code}].
func reject(entries: Array) -> void:
	var codes: Dictionary = {}
	for r in entries:
		codes[r["eventId"]] = r["code"]
	queue = queue.filter(func(e: Dictionary) -> bool: return not codes.has(e["eventId"]))
	for id in codes:
		rejected.append({"eventId": id, "code": codes[id]})
	if rejected.size() > 200:
		rejected = rejected.slice(rejected.size() - 200)


func counts() -> Dictionary:
	return {"queued": queue.size(), "rejected": rejected.size()}

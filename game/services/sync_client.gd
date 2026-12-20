class_name SyncClient
extends Node
## Port of syncEngine.ts. Debounce 300 ms, batches of at most 200, backoff through SyncRules, idempotent re-send (events keep
## their ids until acknowledged), permanent 4xx marks events rejected. Gameplay never waits on it: callers use notify().

signal state_changed(state: Dictionary)
signal snapshot_received(snapshot: Dictionary)
signal player_created(player_id: String)
signal attempt_finished

const DEBOUNCE_MS: int = 300

var api: ApiClient = null
var events: EventLog = null
var player_id: String = ""

var queued: int = 0
var rejected: int = 0
var syncing: bool = false
var last_sync_ok: Variant = null
var failures: int = 0
## Delay of the retry or debounce that is waiting, in milliseconds. 0 when nothing is scheduled.
var scheduled_ms: int = 0

var _running: bool = false
var _timer: Timer = null


func state() -> Dictionary:
	return {
		"queued": queued, "rejected": rejected, "syncing": syncing, "lastSyncOk": last_sync_ok, "failures": failures,
		"status": SyncRules.sync_status({"queued": queued, "rejected": rejected, "syncing": syncing, "lastSyncOk": last_sync_ok}),
	}


func _emit_state() -> void:
	state_changed.emit(state())


func refresh() -> void:
	var c: Dictionary = events.counts()
	queued = c["queued"]
	rejected = c["rejected"]
	_emit_state()


## Call after queueing events. Sends after a short delay so rapid events travel in one batch.
func notify() -> void:
	refresh()
	_schedule(DEBOUNCE_MS)


func _schedule(ms: int) -> void:
	scheduled_ms = ms
	if not is_inside_tree():
		return
	if _timer == null:
		_timer = Timer.new()
		_timer.one_shot = true
		_timer.timeout.connect(_on_timer)
		add_child(_timer)
	_timer.start(float(ms) / 1000.0)


func _on_timer() -> void:
	scheduled_ms = 0
	sync_now()


## Runs now. A second caller waits for the attempt already running.
func sync_now() -> void:
	if _timer != null:
		_timer.stop()
	scheduled_ms = 0
	if _running:
		await attempt_finished
		return
	_running = true
	await _attempt()
	_running = false
	attempt_finished.emit()


func on_online() -> void:
	failures = 0
	sync_now()


func _ensure_player() -> String:
	if not player_id.is_empty():
		return player_id
	var res: ApiResult = await api.post("/api/v1/players", {})
	if res.ok and typeof(res.body) == TYPE_DICTIONARY and Uuid.is_valid(res.body.get("playerId")):
		player_id = res.body["playerId"]
		player_created.emit(player_id)
		return player_id
	return ""


func _fail() -> void:
	failures += 1
	last_sync_ok = false
	_schedule(SyncRules.backoff_delay_ms(failures))


## Sends batches until the queue is empty. Only acknowledged events leave the queue.
func _attempt() -> void:
	refresh()
	if queued == 0:
		return
	syncing = true
	last_sync_ok = null
	_emit_state()
	var ok: bool = await _send_all()
	if ok:
		failures = 0
		last_sync_ok = true
	else:
		_fail()
	syncing = false
	refresh()


func _send_all() -> bool:
	var pid: String = await _ensure_player()
	if pid.is_empty():
		return false
	while true:
		var batch: Array = events.peek(SyncRules.MAX_BATCH)
		if batch.is_empty():
			return true
		var res: ApiResult = await api.post("/api/v1/sync", {"playerId": pid, "events": batch})
		if not res.ok:
			if res.status != 0 and SyncRules.is_permanent_status(res.status):
				var entries: Array = []
				for e in batch:
					entries.append({"eventId": e["eventId"], "code": res.error_code()})
				events.reject(entries)
				refresh()
				continue
			return false
		if not SyncRules.is_valid_sync_response(res.body):
			return false
		var sent: Dictionary = {}
		for e in batch:
			sent[e["eventId"]] = true
		var acked: Array = []
		for id in res.body["acknowledged"]:
			if sent.has(id):
				acked.append(id)
		var bad: Array = []
		for r in res.body["rejected"]:
			if sent.has(r["eventId"]) and not acked.has(r["eventId"]):
				bad.append(r)
		# An answer that settles nothing would loop forever, so it counts as a failure.
		if acked.size() + bad.size() == 0:
			return false
		events.ack(acked)
		if not bad.is_empty():
			events.reject(bad)
		snapshot_received.emit(res.body["progress"])
		refresh()
	return true

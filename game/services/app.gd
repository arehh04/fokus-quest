extends Node
## Autoload "App". Creates the services in order (Settings, SaveStore, EventLog, ApiClient, SyncClient, AiClient, Audio, Tts,
## WebBridge), loads and checks the content pack and the save, and wires the services together. Views reach the services
## through this node; the core folder never references it. It starts no network traffic until start() is called.

signal progress_changed

var settings: Settings
var save_store: SaveStore
var event_log: EventLog
var api: ApiClient
var sync: SyncClient
var ai: AiClient
var audio: Audio
var tts: Tts
var web: WebBridge

var pack: ContentPack = null
## Issues found in the content pack; non-empty means the build is damaged and the game must show the plain error screen.
var boot_issues: Array = []
var progress: Dictionary = Progress.default_progress()
var player_id: String = ""
## False until the child (or a grown-up) has seen the first-run settings screen once. Kept in save.json under local.setupDone.
var setup_done: bool = false
var _started: bool = false


func _ready() -> void:
	settings = _add(Settings.new(), "Settings")
	save_store = _add(SaveStore.new(), "SaveStore")
	event_log = _add(EventLog.new(), "EventLog")
	api = _add(ApiClient.new(), "ApiClient")
	sync = _add(SyncClient.new(), "SyncClient")
	ai = _add(AiClient.new(), "AiClient")
	audio = _add(Audio.new(), "Audio")
	tts = _add(Tts.new(), "Tts")
	web = _add(WebBridge.new(), "WebBridge")
	sync.api = api
	sync.events = event_log
	ai.api = api
	_load_pack()
	_load_save()
	sync.snapshot_received.connect(_on_snapshot)
	sync.player_created.connect(_on_player_created)
	event_log.queued.connect(_on_queued)
	settings.changed.connect(_on_setting_changed)


func _add(node: Node, node_name: String) -> Node:
	node.name = node_name
	add_child(node)
	return node


func _load_pack() -> void:
	pack = ContentPack.bundled()
	if pack == null:
		boot_issues = ["content_pack.json is missing or unreadable"]
		return
	boot_issues = ContentValidator.validate_pack(pack)
	if not boot_issues.is_empty():
		push_error("Content pack rejected: %s" % ", ".join(boot_issues.slice(0, 10)))


func _load_save() -> void:
	var loaded: Dictionary = save_store.load_save()
	var data: Dictionary = loaded["data"]
	var sanitized: Dictionary = Progress.sanitize(data)
	progress = sanitized["progress"]
	player_id = data.get("playerId", "")
	var local: Dictionary = data.get("local", {})
	settings.load_from(progress["settings"], local)
	setup_done = local.get("setupDone", false) == true
	event_log.restore(save_store.load_queue(), int(local.get("seq", 0)), local.get("rejected", []))
	sync.player_id = player_id
	sync.refresh()


## Begins background sync. Not called in tests.
func start() -> void:
	if _started:
		return
	_started = true
	api.base_url = ApiClient.resolve_base_url(OS.get_environment("FOKUS_API_URL"), "", "", OS.is_debug_build())
	api.web_origin = web.origin()
	event_log.emit("session_started", {})
	sync.sync_now()


func save_now() -> void:
	var d: Dictionary = progress.duplicate(true)
	d["settings"] = settings.synced_values()
	if not player_id.is_empty():
		d["playerId"] = player_id
	d["local"] = {"textSize": settings.text_size, "seq": event_log.seq, "rejected": event_log.rejected, "setupDone": setup_done}
	save_store.save(d)
	save_store.save_queue(event_log.queue)


func set_progress(next: Dictionary) -> void:
	progress = next
	save_now()
	progress_changed.emit()


func _on_queued(_event: Dictionary) -> void:
	save_store.save_queue(event_log.queue)
	if _started:
		sync.notify()


func _on_setting_changed(key: String) -> void:
	var payload: Dictionary = settings.event_payload(key)
	if not payload.is_empty():
		event_log.emit("settings_changed", payload)
	save_now()


func _on_player_created(id: String) -> void:
	player_id = id
	save_now()


func _on_snapshot(snapshot: Dictionary) -> void:
	if pack == null:
		return
	set_progress(SyncRules.merge_snapshot(progress, snapshot, pack.levels, pack.worlds))

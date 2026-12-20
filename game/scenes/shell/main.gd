extends Control
## Main scene: title, first-run settings, hub, one level at a time, the grown-ups' area and the sync badge. Screens are built in
## code and swapped here; no rule lives in this file.

const SYNC_TEXT: Dictionary = {
	"saved_server": "Saved", "saved_local": "Saved on this device", "pending": "Saving...", "rejected": "Some progress could not be synced",
}

var screen: Control = null
var hub: HubScene = null
var level_screen: LevelScreen = null
var controller: LevelController = null
var sync_badge: Label = null
var session_levels_done: int = 0
## Tests turn this off before adding the scene so no sync starts.
var autostart_sync: bool = true

var _bg: ColorRect
var _holder: Control
var _debug_hook: Object = null


func _ready() -> void:
	_bg = ColorRect.new()
	_bg.color = Color("cdeedd")
	_bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_bg)
	_holder = Control.new()
	_holder.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(_holder)
	sync_badge = UI.label("", false)
	sync_badge.z_index = 10
	add_child(sync_badge)
	# Bottom-left of the real window, not a fixed y: on a tall phone window a fixed y lands on top of the answers.
	sync_badge.set_anchors_and_offsets_preset(Control.PRESET_BOTTOM_LEFT, Control.PRESET_MODE_MINSIZE, 16)
	sync_badge.grow_vertical = Control.GROW_DIRECTION_BEGIN
	apply_settings()
	App.settings.changed.connect(func(_k: String) -> void: apply_settings())
	App.sync.state_changed.connect(_on_sync_state)
	_on_sync_state(App.sync.state())
	if autostart_sync and not "--no-sync" in OS.get_cmdline_user_args():
		App.start()
	_attach_debug_hook()
	if not App.boot_issues.is_empty():
		show_error()
	elif not App.setup_done:
		show_settings(true)
	else:
		show_title()


func apply_settings() -> void:
	MotionPrefs.refresh(App.settings.reduced_motion, App.web.prefers_reduced_motion())
	theme = AppTheme.build(App.settings.text_size)
	App.audio.enabled = App.settings.sound


func _on_sync_state(s: Dictionary) -> void:
	sync_badge.text = String(SYNC_TEXT.get(s["status"], ""))
	if not App.save_store.persistent():
		sync_badge.text += "  (progress will not be kept on this device)"


func _attach_debug_hook() -> void:
	if not OS.has_feature("web-debug"):
		return
	var path := "res://scenes/shell/debug_hook.gd"
	if ResourceLoader.exists(path):
		_debug_hook = load(path).new()
		_debug_hook.attach(self)


func _show(node: Control) -> void:
	UI.clear_children(_holder)
	screen = node
	hub = null
	level_screen = null
	_holder.add_child(node)


func _center(content: Control) -> Control:
	var c := CenterContainer.new()
	c.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var p := UI.panel(Color("fffdf5"))
	p.custom_minimum_size = Vector2(620, 0)
	p.add_child(content)
	c.add_child(p)
	return c


func show_error() -> void:
	var box := UI.vbox(12)
	box.add_child(UI.heading("The game files are damaged"))
	box.add_child(UI.label("Please reinstall the game or ask a grown-up to help."))
	_show(_center(box))


func show_title() -> void:
	var box := UI.vbox(16)
	box.add_child(UI.heading("Fokus Quest"))
	box.add_child(UI.label("Explore the village at your own pace."))
	box.add_child(PendingBadge.new())
	box.add_child(UI.button("Play", show_hub, 220))
	box.add_child(UI.button("Settings", func() -> void: show_settings(false), 220))
	box.add_child(UI.button("Grown-ups", show_gate, 220))
	_show(_center(box))


func _choice_row(title: String, options: Array, current: Variant, on_pick: Callable) -> Control:
	var row := UI.vbox(6)
	row.add_child(UI.label(title))
	var line := UI.hbox(8)
	for o in options:
		var b := UI.button(String(o[0]), on_pick.bind(o[1]), 120)
		b.toggle_mode = true
		b.button_pressed = (o[1] == current)
		line.add_child(b)
	row.add_child(line)
	return row


func show_settings(first_run: bool) -> void:
	var box := UI.vbox(14)
	box.add_child(UI.heading("Settings"))
	box.add_child(_choice_row("Calmer animations", [["Follow device", null], ["On", true], ["Off", false]], App.settings.reduced_motion, _set_setting.bind("reducedMotion", first_run)))
	box.add_child(_choice_row("Text size", [["Normal", "normal"], ["Large", "large"]], App.settings.text_size, _set_setting.bind("textSize", first_run)))
	box.add_child(_choice_row("Sound", [["Off", false], ["On", true]], App.settings.sound, _set_setting.bind("sound", first_run)))
	box.add_child(_choice_row("Avatar colour", [["1", 0], ["2", 1], ["3", 2], ["4", 3]], App.settings.avatar, _set_setting.bind("avatar", first_run)))
	box.add_child(UI.button("Continue" if first_run else "Back", _finish_settings, 220))
	_show(_center(box))


func _set_setting(value: Variant, key: String, first_run: bool) -> void:
	App.settings.set_value(key, value)
	show_settings(first_run)


func _finish_settings() -> void:
	App.setup_done = true
	App.save_now()
	show_title()


func show_hub() -> void:
	var h := HubScene.new()
	_show(h)
	hub = h
	hub.setup(App.pack, App.progress, App.settings.avatar)
	hub.play_requested.connect(start_level)
	hub.report_requested.connect(show_gate)


func start_level(level: Dictionary) -> void:
	controller = LevelController.new()
	controller.clock = Callable(Time, "get_ticks_msec")
	controller.commit = _on_commit
	controller.session_levels_done = session_levels_done
	add_child(controller)
	controller.begin(App.pack, level, App.progress, App.event_log)
	level_screen = LevelScreen.new()
	_show_level(level_screen)
	level_screen.setup(controller)
	level_screen.exit_requested.connect(_leave_level)
	level_screen.next_level_requested.connect(func(id: String) -> void:
		_leave_level(false)
		start_level(App.pack.level_by_id(id)))


func _show_level(s: LevelScreen) -> void:
	UI.clear_children(_holder)
	screen = s
	hub = null
	_holder.add_child(s)


func _on_commit(outcome: Dictionary) -> void:
	session_levels_done += 1
	App.set_progress(outcome["progress"])


func _leave_level(go_hub: bool = true) -> void:
	if controller != null:
		controller.queue_free()
		controller = null
	if go_hub:
		show_hub()


func show_gate() -> void:
	var a: int = 6
	var b: int = 7
	var box := UI.vbox(14)
	box.add_child(UI.heading("Grown-ups only"))
	box.add_child(UI.label("To continue, what is %d + %d?" % [a, b]))
	var row := UI.hbox(10)
	for n in [11, a + b, 15]:
		row.add_child(UI.button(str(n), func() -> void: show_report() if n == a + b else show_title(), 100))
	box.add_child(row)
	_show(_center(box))


func show_report() -> void:
	var box := UI.vbox(10)
	box.add_child(UI.heading("Progress summary"))
	box.add_child(PendingBadge.new())
	var p: Dictionary = App.progress
	box.add_child(UI.label("XP: %d" % int(p["xp"])))
	for l in App.pack.levels:
		var done: bool = p["completed"].has(l["id"])
		box.add_child(UI.label("Level %d: %s" % [int(l["order"]), ("done, %d of 3 stars" % Progress.level_stars(p, l["id"])) if done else "not finished"]))
	box.add_child(UI.label("The full written report is in the web app. This summary is from this device."))
	box.add_child(UI.button("Back", show_title, 160))
	_show(_center(box))

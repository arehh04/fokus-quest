class_name LevelScreen
extends Control
## One level: header, coach line, and the view for the stage the presentation queue says is shown. Holds no rule.

signal exit_requested
signal next_level_requested(level_id: String)

const STAGE_GUIDE: Dictionary = {
	"discover": "Let us explore the ideas first. Move at your own pace.",
	"play": "Choose the answer that fits best. You can always try again.",
	"understand": "Here is what you discovered in this round.",
	"review": "A short review helps the idea settle in. Nothing was lost.",
	"progress": "Quest complete. Look at what you earned!",
}

var ctrl: LevelController = null
var view: Control = null
var title_label: Label
var coach_label: Label
var banner: Label
var body: VBoxContainer
var pause_button: Button
var _idle: Timer
var _intro_line: String = ""
var _shown_break: String = ""


func setup(controller: LevelController) -> void:
	ctrl = controller
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	var root := UI.vbox(10)
	root.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT, Control.PRESET_MODE_MINSIZE, 16)
	add_child(root)
	var head := UI.hbox(12)
	head.add_child(UI.icon_button("res://assets/own/ui/close.svg", "Leave the level", func() -> void: exit_requested.emit()))
	title_label = UI.heading("Level %d: %s" % [ctrl.level["order"], ctrl.level["title"]])
	title_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	head.add_child(title_label)
	pause_button = UI.icon_button("res://assets/own/ui/pause.svg", "Take a break", ctrl.open_break)
	head.add_child(pause_button)
	root.add_child(head)
	var coach_row := UI.hbox(10)
	var pipit := TextureRect.new()
	pipit.texture = UI.tex("res://assets/own/hub/pipit.svg")
	pipit.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	pipit.custom_minimum_size = Vector2(56, 56)
	coach_row.add_child(pipit)
	coach_label = UI.label("")
	coach_label.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	coach_row.add_child(coach_label)
	root.add_child(coach_row)
	banner = UI.label("")
	banner.visible = false
	root.add_child(banner)
	body = UI.vbox(12)
	body.size_flags_vertical = Control.SIZE_EXPAND_FILL
	root.add_child(body)
	_idle = Timer.new()
	_idle.wait_time = 1.0
	_idle.timeout.connect(ctrl.idle_tick)
	add_child(_idle)
	var intro: Dictionary = Companion.choose_line({"event": "level_intro", "facts": {}, "locale": "en"}, ctrl.pack.companion, 0)
	_intro_line = intro["text"]
	ctrl.shown_stage_changed.connect(func(_s: String) -> void: render())
	ctrl.changed.connect(_update_chrome)
	ctrl.completed.connect(func(_o: Dictionary) -> void: pass)
	render()


## Screens that handle input call this on any interaction.
func touch() -> void:
	ctrl.touch()


func _update_chrome() -> void:
	var s: LevelState = ctrl.state
	var playing: bool = ctrl.shown_stage == "play" or ctrl.shown_stage == "review"
	pause_button.visible = playing
	if not s.coach.is_empty():
		coach_label.text = s.coach["line"]["text"]
	elif coach_label.text == "":
		coach_label.text = _intro_line if ctrl.shown_stage == "discover" else STAGE_GUIDE[ctrl.shown_stage]
	if s.nudge and playing:
		banner.text = "Take your time. A hint or a short break is there if you want one."
		banner.visible = true
	elif s.constraints.get("breakOffered", false) == true and playing and s.break_view == "":
		banner.text = "A short break is available whenever you like. Your progress is safe."
		banner.visible = true
	else:
		banner.visible = false
	_idle.paused = s.break_view != ""
	if s.break_view != _shown_break:
		render()


func render() -> void:
	# A board view that is replaced mid-timeline (a break opens) never reports "finished", so tell the controller or the board
	# stays locked after the break (debug-log D-4).
	var orphaned_timeline: bool = view is BoardPanel and ctrl.busy
	UI.clear_children(body)
	view = null
	var s: LevelState = ctrl.state
	_shown_break = s.break_view
	if s.coach.is_empty():
		coach_label.text = _intro_line if ctrl.shown_stage == "discover" else STAGE_GUIDE[ctrl.shown_stage]
	if (ctrl.shown_stage == "play" or ctrl.shown_stage == "review") and _idle.is_stopped():
		_idle.start()
	if s.break_view != "":
		view = _break_view(s.break_view)
	else:
		match ctrl.shown_stage:
			"discover": view = _discover_view()
			"play", "review": view = _activity_view()
			"understand": view = _understand_view()
			"progress": view = _progress_view()
	body.add_child(view)
	_update_chrome_light()
	if orphaned_timeline:
		ctrl.timeline_finished()


func _update_chrome_light() -> void:
	pause_button.visible = (ctrl.shown_stage == "play" or ctrl.shown_stage == "review") and ctrl.state.break_view == ""


func _activity_view() -> Control:
	var s: LevelState = ctrl.state
	var type: String = s.plan["activityType"]
	if s.stage == "review" and type == "match-pair" and not LevelMachine.review_uses_match(s):
		type = "quick-tap"
	if s.stage == "review" and type == "sort":
		type = "quick-tap"
	match type:
		"match-board":
			var p := BoardPanel.new()
			p.setup(ctrl, Vector2(560, 500))
			return p
		"match-pair":
			var v := MatchPairView.new()
			v.setup(ctrl)
			return v
		"sort":
			var v2 := SortView.new()
			v2.setup(ctrl)
			return v2
	var q := QuickTapView.new()
	q.setup(ctrl)
	return q


func _discover_view() -> Control:
	var box := UI.vbox(14)
	box.add_child(PendingBadge.new())
	var s: LevelState = ctrl.state
	var ids: Array = ctrl.level["discoverConceptIds"]
	box.add_child(UI.heading(String(ctrl.level["discoverTitle"])))
	var last: bool = true
	if ctrl.level["discoverStyle"] == "cards":
		var c: Dictionary = ctrl.pack.concept_by_id(ids[s.discover_index])
		var card := UI.panel(Color("ffffff"))
		var inner := UI.vbox(8)
		inner.add_child(UI.heading(String(c["title"])))
		inner.add_child(UI.label(String(c["text"])))
		card.add_child(inner)
		box.add_child(card)
		last = s.discover_index >= ids.size() - 1
	else:
		for id in ids:
			var c2: Dictionary = ctrl.pack.concept_by_id(id)
			box.add_child(UI.label("%s: %s" % [c2["title"], c2["meaning"]]))
	box.add_child(UI.button("Start playing" if last else "Next", ctrl.next_discover, 220))
	return box


func _understand_view() -> Control:
	var s: LevelState = ctrl.state
	var box := UI.vbox(12)
	var ids: Array = ctrl.level["playConceptIds"]
	box.add_child(UI.heading("You got %d of %d on the first try" % [LevelMachine.first_try_correct_count(s), ids.size()]))
	for id in ids:
		var c: Dictionary = ctrl.pack.concept_by_id(id)
		var again: bool = s.first_try.get(id, true) == false
		box.add_child(UI.label("%s: %s" % [c["title"], ("Let's look again. " + c["text"]) if again else c["meaning"]]))
	var missed: Array = LevelMachine.missed_items(s)
	box.add_child(UI.label("Mistakes are part of learning. Nothing was lost. Next, a short review of the ideas above." if not missed.is_empty() else "You understood every idea. Nothing to review."))
	box.add_child(UI.button("Start review" if not missed.is_empty() else "Continue", ctrl.start_review_or_progress, 220))
	return box


func _progress_view() -> Control:
	var o: Dictionary = ctrl.outcome
	var box := UI.vbox(12)
	box.add_child(UI.heading("Quest complete!"))
	var stars := UI.hbox(8)
	for i in 3:
		var t := TextureRect.new()
		t.texture = UI.tex("res://assets/own/ui/star.svg" if i < int(o["starsEarned"]) else "res://assets/own/ui/star_empty.svg")
		t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		t.custom_minimum_size = Vector2(64, 64)
		stars.add_child(t)
	box.add_child(stars)
	box.add_child(UI.label("+%d XP (shown until the server confirms it)" % int(o["xpGained"])))
	var viewer := Reward3DViewer.new()
	viewer.setup(int(o["starsEarned"]))
	box.add_child(viewer)
	var row := UI.hbox(12)
	var next_id: Variant = o.get("unlockedLevelId")
	if next_id != null:
		row.add_child(UI.button("Next level", func() -> void: next_level_requested.emit(String(next_id)), 200))
	row.add_child(UI.button("Back to the village", func() -> void: exit_requested.emit(), 240))
	box.add_child(row)
	return box


func _break_view(kind: String) -> Control:
	var box := UI.vbox(14)
	box.set_meta("break_" + kind, true)
	if kind == "offer":
		box.add_child(UI.heading("Would you like a short break?"))
		box.add_child(UI.label("Your progress is safe."))
		box.add_child(UI.button("Take a break", ctrl.open_break, 220))
		box.add_child(UI.button("Keep playing", ctrl.keep_playing, 220))
	else:
		box.add_child(UI.heading("Rest for as long as you like"))
		box.add_child(UI.label("Breathe in slowly, and breathe out."))
		box.add_child(UI.button("I am ready", ctrl.resume, 220))
		box.add_child(UI.button("Rest a little longer", ctrl.keep_resting, 220))
	return box

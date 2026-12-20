extends RefCounted
## Compiled into the "web-debug" export preset only (the release presets exclude this file). Exposes window.fokusTest so a
## browser script can drive the game, because a canvas has no DOM to query:
##   state() -> writes JSON text to window.fokusTestLast (a callback return value does not reach JavaScript), start(levelId), answer(correct), swap(ax, ay, bx, by), skipTo(stage), settle()
## Every call goes through the same controller and view methods that real input uses.

var main: Control = null
var _keep: Array = []
var _win: JavaScriptObject = null


func attach(m: Control) -> void:
	main = m
	if not OS.has_feature("web"):
		return
	var win: JavaScriptObject = JavaScriptBridge.get_interface("window")
	_win = win
	var api: JavaScriptObject = JavaScriptBridge.create_object("Object")
	for name in ["state", "start", "answer", "swap", "skipTo", "settle", "setting"]:
		var cb: JavaScriptObject = JavaScriptBridge.create_callback(Callable(self, "_" + name))
		_keep.append(cb)
		api[name] = cb
	win.fokusTest = api


func _focus() -> Variant:
	var f: Control = main.get_viewport().gui_get_focus_owner()
	if f == null:
		return null
	return {"class": f.get_class(), "board": f is BoardView, "text": f.text if "text" in f else "", "disabled": f.disabled if "disabled" in f else false}


## setting(key, value): same call the settings screen makes ("textSize" "large", "reducedMotion" true).
func _setting(args: Array) -> void:
	App.settings.set_value(String(args[0]), args[1])


func _ctrl() -> LevelController:
	return main.controller


func _state(_args: Array) -> String:
	var s: Dictionary = {"screen": main.screen.get_class() if main.screen != null else "", "progress": App.progress, "level": null,
		"playerId": App.player_id, "sync": App.sync.state(), "reducedMotion": MotionPrefs.reduced, "textSize": App.settings.text_size,
		"focus": _focus(), "avatar": null, "board": null, "quick": null}
	if main.hub != null:
		var p: Vector2 = main.hub.avatar.global_position
		s["avatar"] = [p.x, p.y]
		s["cardOpen"] = main.hub.card.visible
	var c: LevelController = _ctrl()
	if c != null:
		s["level"] = {"id": c.level["id"], "stage": c.state.stage, "shown": c.shown_stage, "plan": c.state.plan, "evidence": c.state.evidence, "busy": c.busy}
	if main.level_screen != null and main.screen == main.level_screen and main.level_screen.view != null:
		var v: Control = main.level_screen.view
		if v is BoardPanel and c != null and c.clue != null:
			var bv: BoardView = v.board_view
			var mv: Variant = HintFinder.first_target_move(c.clue.board, c.clue.target_kind())
			s["board"] = {"cols": bv.cols, "cursor": bv.cursor, "selected": bv.selected,
				"hint": null if mv == null else [mv["a"].x, mv["a"].y, mv["b"].x, mv["b"].y]}
		elif v is QuickTapView:
			s["quick"] = {"correct": String(v.concept()["title"]), "answered": v.answered}
	var text: String = JSON.stringify(s)
	if _win != null:
		_win.fokusTestLast = text
	return text


## Completes the first-run settings screen and opens the village, so a script can start without clicking the canvas.
func _settle(_args: Array) -> void:
	if not App.setup_done:
		main._finish_settings()
	main.show_hub()


func _start(args: Array) -> void:
	if main.controller != null:
		main._leave_level(false)
	main.start_level(App.pack.level_by_id(String(args[0])))


func _skipTo(args: Array) -> void:
	var c: LevelController = _ctrl()
	var guard: int = 0
	while c != null and c.state.stage == "discover" and String(args[0]) != "discover" and guard < 20:
		c.next_discover()
		guard += 1
	if c != null and c.state.stage == "understand" and String(args[0]) != "understand":
		c.start_review_or_progress()


## Answers the next item of a ported level (correct or not), or the next clue of a board level by playing a hint move.
func _answer(args: Array) -> void:
	var c: LevelController = _ctrl()
	if c == null:
		return
	var want: bool = args.size() > 0 and bool(args[0])
	var v: Control = main.level_screen.view
	if v is QuickTapView:
		var q: QuickTapView = v
		if q.answered:
			q.check()
		var cid: String = q.concept()["id"]
		var pick: String = cid
		if not want:
			for o in q.option_ids:
				if o != cid and not q.wrong.has(o):
					pick = o
					break
		q.choose(pick)
		q.check()
		if want:
			q.check()
	elif v is BoardPanel and c.clue != null:
		var m: Variant = HintFinder.first_target_move(c.clue.board, c.clue.target_kind())
		if m != null:
			c.swap(m["a"], m["b"])


func _swap(args: Array) -> void:
	var c: LevelController = _ctrl()
	if c != null:
		c.swap(Vector2i(int(args[0]), int(args[1])), Vector2i(int(args[2]), int(args[3])))

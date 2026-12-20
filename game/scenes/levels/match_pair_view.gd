class_name MatchPairView
extends VBoxContainer
## Match the Pair: tap a pillar, then the meaning that fits it. A wrong match does not stick.

var ctrl: LevelController = null
var item_ids: Array = []
var matched: Array = []
var left: String = ""
var message: String = ""

var _lists: HBoxContainer
var _msg: Label


func setup(controller: LevelController) -> void:
	ctrl = controller
	item_ids = ctrl.state.plan["itemIds"].duplicate()
	add_theme_constant_override("separation", 14)
	add_child(PendingBadge.new())
	add_child(UI.heading("Match each pillar with what it means."))
	_lists = UI.hbox(24)
	add_child(_lists)
	_msg = UI.label("")
	add_child(_msg)
	_render()


func _meaning_order() -> Array:
	return StableSort.sort_by(item_ids.duplicate(), func(id: String) -> int: return StableHash.of("meaning:" + id))


func _render() -> void:
	UI.clear_children(_lists)
	var lbox := UI.vbox(10)
	var rbox := UI.vbox(10)
	for id in item_ids:
		if matched.has(id):
			continue
		var c: Dictionary = ctrl.pack.concept_by_id(id)
		var b := UI.button(String(c["title"]), pick_left.bind(id), 220)
		b.toggle_mode = true
		b.button_pressed = (left == id)
		lbox.add_child(b)
	for id in _meaning_order():
		if matched.has(id):
			continue
		var c: Dictionary = ctrl.pack.concept_by_id(id)
		var b := UI.button(String(c["meaning"]), pick_right.bind(id), 380)
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		rbox.add_child(b)
	_lists.add_child(lbox)
	_lists.add_child(rbox)
	_msg.text = message


func pick_left(id: String) -> void:
	ctrl.touch()
	left = id
	_render()


func pick_right(id: String) -> void:
	if left == "":
		message = "Tap a pillar first."
		_render()
		return
	var ok: bool = left == id
	ctrl.answer_item(left, ok, id)
	message = ctrl.feedback_text
	if ok:
		matched.append(left)
	left = ""
	_render()
	if matched.size() == item_ids.size():
		ctrl.finish_activity()

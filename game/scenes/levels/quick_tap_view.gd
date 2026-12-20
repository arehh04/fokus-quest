class_name QuickTapView
extends VBoxContainer
## Quick Tap: choose an answer, then Check. A wrong answer is greyed out and costs nothing.

var ctrl: LevelController = null
var index: int = 0
var selected: String = ""
var answered: bool = false
var wrong: Array = []
var item_ids: Array = []
var option_ids: Array = []
var message: String = ""

var _prompt: Label
var _option_box: VBoxContainer
var _msg: Label
var _check: Button
var _hint_label: Label
var _count: int = -1


func setup(controller: LevelController) -> void:
	ctrl = controller
	item_ids = ctrl.state.plan["itemIds"].duplicate()
	add_theme_constant_override("separation", 14)
	add_child(PendingBadge.new())
	_prompt = UI.heading("")
	add_child(_prompt)
	_option_box = UI.vbox(10)
	add_child(_option_box)
	_hint_label = UI.label("")
	add_child(_hint_label)
	_msg = UI.label("")
	add_child(_msg)
	_check = UI.button("Check answer", check, 220)
	add_child(_check)
	ctrl.changed.connect(_on_changed)
	_render()


func concept() -> Dictionary:
	return ctrl.pack.concept_by_id(item_ids[index])


func _pool() -> Array:
	var pool: Array = []
	for id in ctrl.level["playConceptIds"]:
		pool.append(ctrl.pack.concept_by_id(id))
	return pool


func _on_changed() -> void:
	if LevelMachine.current_option_count(ctrl.state) != _count and not answered:
		_render()


func _render() -> void:
	var c: Dictionary = concept()
	_count = LevelMachine.current_option_count(ctrl.state)
	_prompt.text = String(c["prompt"])
	option_ids = []
	for o in ContentPolicy.ordered_options(c, _pool(), _count):
		option_ids.append(o["id"])
	UI.clear_children(_option_box)
	for o in ContentPolicy.ordered_options(c, _pool(), _count):
		var id: String = o["id"]
		var b := UI.button(String(o["title"]), choose.bind(id), 300)
		b.disabled = wrong.has(id) or answered
		b.toggle_mode = true
		b.button_pressed = (selected == id)
		_option_box.add_child(b)
	_hint_label.text = ("Hint: " + String(c["hint"])) if ctrl.hints_enabled() else ""
	_msg.text = message
	_check.text = ("Next" if index < item_ids.size() - 1 else "Finish") if answered else "Check answer"


func choose(id: String) -> void:
	if answered or wrong.has(id):
		return
	ctrl.touch()
	selected = id
	_render()


func check() -> void:
	if answered:
		_next()
		return
	if selected == "":
		return
	var c: Dictionary = concept()
	var ok: bool = selected == c["id"]
	var chosen: String = selected
	ctrl.answer_item(c["id"], ok, chosen)
	if ok:
		answered = true
		message = "%s %s" % [ctrl.feedback_text, c["text"]]
	else:
		wrong.append(chosen)
		selected = ""
		message = ctrl.feedback_text
	_render()


func _next() -> void:
	if index >= item_ids.size() - 1:
		ctrl.finish_activity()
		return
	index += 1
	wrong = []
	selected = ""
	answered = false
	message = ""
	_render()

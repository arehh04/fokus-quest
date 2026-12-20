class_name SortView
extends VBoxContainer
## Sort into Groups: tap a pillar, then the group it belongs to.

var ctrl: LevelController = null
var item_ids: Array = []
var sorted: Dictionary = {}
var picked: String = ""
var message: String = "Tap a pillar, then tap the group it belongs to."

var _items: HFlowContainer
var _groups: HBoxContainer
var _msg: Label


func setup(controller: LevelController) -> void:
	ctrl = controller
	item_ids = ctrl.state.plan["itemIds"].duplicate()
	add_theme_constant_override("separation", 14)
	add_child(PendingBadge.new())
	add_child(UI.heading("Sort the pillars into their groups."))
	_items = HFlowContainer.new()
	_items.add_theme_constant_override("h_separation", 10)
	_items.add_theme_constant_override("v_separation", 10)
	add_child(_items)
	_groups = UI.hbox(16)
	add_child(_groups)
	_msg = UI.label("")
	add_child(_msg)
	_render()


func _render() -> void:
	UI.clear_children(_items)
	UI.clear_children(_groups)
	for id in item_ids:
		if sorted.has(id):
			continue
		var b := UI.button(String(ctrl.pack.concept_by_id(id)["title"]), pick_item.bind(id), 160)
		b.toggle_mode = true
		b.button_pressed = (picked == id)
		_items.add_child(b)
	for g in ctrl.level.get("groups", []):
		_groups.add_child(UI.button(String(g["label"]), put_in.bind(String(g["id"])), 200))
	_msg.text = message


func pick_item(id: String) -> void:
	ctrl.touch()
	picked = id
	_render()


func put_in(group_id: String) -> void:
	if picked == "":
		message = "Tap a pillar first."
		_render()
		return
	var c: Dictionary = ctrl.pack.concept_by_id(picked)
	var ok: bool = c["group"] == group_id
	ctrl.answer_item(picked, ok, group_id)
	message = ctrl.feedback_text
	if ok:
		sorted[picked] = group_id
	picked = ""
	_render()
	if sorted.size() == item_ids.size():
		ctrl.finish_activity()

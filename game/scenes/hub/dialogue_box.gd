class_name DialogueBox
extends PanelContainer
## NPC dialogue with tap choices only. There is no text field anywhere in this scene (AC-27).

signal closed

var npc: Dictionary = {}
var line_index: int = 0

var _name: Label
var _line: Label
var _choices: VBoxContainer


func _ready() -> void:
	visible = false
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color("fffdf5")
	sb.border_color = UI.INK
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(18)
	sb.set_content_margin_all(18)
	add_theme_stylebox_override("panel", sb)
	var box := UI.vbox(10)
	add_child(box)
	_name = UI.heading("")
	box.add_child(_name)
	_line = UI.label("")
	box.add_child(_line)
	box.add_child(PendingBadge.new())
	_choices = UI.vbox(8)
	box.add_child(_choices)


func open(p_npc: Dictionary) -> void:
	npc = p_npc
	line_index = 0
	visible = true
	_show()


func _show() -> void:
	var lines: Array = npc["lines"]
	_name.text = String(npc["name"])
	_line.text = String(lines[line_index]["text"])
	UI.clear_children(_choices)
	if line_index < lines.size() - 1:
		for r in npc["replies"]:
			_choices.add_child(UI.button(String(r["text"]), choose.bind(String(r["key"])), 260))
	_choices.add_child(UI.button("Close", close, 160))


## A tap on a reply moves to the next line.
func choose(_key: String) -> void:
	if line_index < npc["lines"].size() - 1:
		line_index += 1
		_show()
	else:
		close()


func close() -> void:
	visible = false
	closed.emit()

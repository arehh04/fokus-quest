class_name ClueBar
extends VBoxContainer
## The current clue (the concept's question), the Hint button when hints are on, and the score flair (HUD only).

signal hint_pressed

var clue_label: Label
var feedback_label: Label
var score_label: Label
var hint_button: Button
var progress_label: Label


func _init() -> void:
	add_theme_constant_override("separation", 8)
	progress_label = UI.label("")
	add_child(progress_label)
	clue_label = UI.label("")
	clue_label.add_theme_font_size_override("font_size", int(AppTheme.base_size * 1.15))
	clue_label.custom_minimum_size.x = 280
	add_child(clue_label)
	feedback_label = UI.label("")
	add_child(feedback_label)
	var row := UI.hbox(12)
	score_label = UI.label("Board score: 0", false)
	row.add_child(score_label)
	hint_button = UI.button("Hint", func() -> void: hint_pressed.emit())
	hint_button.visible = false
	row.add_child(hint_button)
	add_child(row)


func show_clue(concept: Dictionary, index: int, total: int) -> void:
	clue_label.text = String(concept.get("prompt", concept.get("title", "")))
	progress_label.text = "Clue %d of %d" % [mini(index + 1, total), total]


func show_feedback(text: String) -> void:
	feedback_label.text = text


func set_score(total: int) -> void:
	score_label.text = "Board score: %d" % total


func set_hints(enabled: bool) -> void:
	hint_button.visible = enabled

class_name BoardLegend
extends VBoxContainer
## Which token shape is which concept, for the kinds on the board now.


func show_palette(board: Board, pack: ContentPack) -> void:
	UI.clear_children(self)
	add_theme_constant_override("separation", 6)
	add_child(UI.label("Tokens", false))
	var kinds: Array = Array(board.palette)
	kinds.sort()
	for k in kinds:
		var row := UI.hbox(8)
		var icon := TextureRect.new()
		icon.texture = UI.tex("res://assets/own/tokens/token_%d.svg" % (int(k) % 6))
		icon.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		icon.custom_minimum_size = Vector2(40, 40)
		row.add_child(icon)
		var concept: Dictionary = pack.concept_by_id(board.tokens[k])
		row.add_child(UI.label(String(concept.get("title", board.tokens[k])), false))
		add_child(row)

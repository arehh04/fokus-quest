class_name AppTheme
extends RefCounted
## One Theme for the whole game: Fredoka, rounded buttons and panels, larger text when the local text size is "large".

const FONT_PATH := "res://assets/third_party/fredoka/Fredoka.ttf"
const SIZES: Dictionary = {"normal": 22, "large": 30}

static var base_size: int = 22


static func build(text_size: String) -> Theme:
	base_size = int(SIZES.get(text_size, 22))
	var t := Theme.new()
	if ResourceLoader.exists(FONT_PATH):
		t.default_font = load(FONT_PATH)
	t.default_font_size = base_size
	for kind in ["Label", "Button", "CheckButton", "RichTextLabel"]:
		t.set_color("font_color", kind, UI.INK)
	t.set_color("font_hover_color", "Button", UI.INK)
	t.set_color("font_pressed_color", "Button", UI.INK)
	t.set_color("font_focus_color", "Button", UI.INK)
	t.set_color("font_disabled_color", "Button", Color("6b7f75"))
	t.set_stylebox("normal", "Button", _box(Color("ffffff"), UI.INK, 2))
	t.set_stylebox("hover", "Button", _box(UI.MIST, UI.INK, 2))
	t.set_stylebox("pressed", "Button", _box(UI.GOLD, UI.INK, 3))
	t.set_stylebox("disabled", "Button", _box(Color("e8eeea"), Color("9fb0a7"), 2))
	t.set_stylebox("focus", "Button", _box(Color(0, 0, 0, 0), Color("1c5fd6"), 4))
	return t


static func _box(bg: Color, border: Color, width: int) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(width)
	sb.set_corner_radius_all(14)
	sb.content_margin_left = 16
	sb.content_margin_right = 16
	sb.content_margin_top = 8
	sb.content_margin_bottom = 8
	return sb

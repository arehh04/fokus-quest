class_name UI
extends RefCounted
## Small builders for the code-built scenes. Every control made here is at least 48 dp square (architecture 6.7).

const INK := Color("16543a")
const CREAM := Color("fff8e8")
const GREEN := Color("4fb286")
const GOLD := Color("f2b84b")
const MIST := Color("cdeedd")

static var _tex_cache: Dictionary = {}


static func tex(path: String) -> Texture2D:
	if not _tex_cache.has(path):
		_tex_cache[path] = load(path) as Texture2D
	return _tex_cache[path]


static func min_touch() -> float:
	return Units.dp(48.0)


static func button(text: String, on_pressed: Callable = Callable(), min_width: float = 0.0) -> Button:
	var b := Button.new()
	b.text = text
	b.custom_minimum_size = Vector2(maxf(min_touch(), min_width), min_touch())
	b.focus_mode = Control.FOCUS_ALL
	if on_pressed.is_valid():
		b.pressed.connect(on_pressed)
	return b


static func icon_button(icon_path: String, label: String, on_pressed: Callable) -> Button:
	var b := button("", on_pressed)
	b.icon = tex(icon_path)
	b.expand_icon = true
	b.tooltip_text = label
	b.accessibility_name = label
	b.custom_minimum_size = Vector2(min_touch(), min_touch())
	return b


static func label(text: String, wrap: bool = true) -> Label:
	var l := Label.new()
	l.text = text
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return l


static func heading(text: String) -> Label:
	var l := label(text)
	l.add_theme_font_size_override("font_size", int(AppTheme.base_size * 1.4))
	return l


static func vbox(sep: int = 12) -> VBoxContainer:
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", sep)
	return v


static func hbox(sep: int = 12) -> HBoxContainer:
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", sep)
	return h


static func panel(color: Color = Color.WHITE) -> PanelContainer:
	var p := PanelContainer.new()
	var sb := StyleBoxFlat.new()
	sb.bg_color = color
	sb.set_corner_radius_all(16)
	sb.set_content_margin_all(16)
	sb.border_color = INK
	sb.set_border_width_all(2)
	p.add_theme_stylebox_override("panel", sb)
	return p


static func clear_children(n: Node) -> void:
	for c in n.get_children():
		n.remove_child(c)
		c.queue_free()

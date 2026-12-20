class_name PendingBadge
extends PanelContainer
## "Demo content — pending review" label shown on every card and level screen (architecture 6.5).

const TEXT := "Demo content \u2014 pending review"


func _ready() -> void:
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color("fff1c2")
	sb.border_color = Color("b88a1a")
	sb.set_border_width_all(2)
	sb.set_corner_radius_all(10)
	sb.set_content_margin_all(6)
	add_theme_stylebox_override("panel", sb)
	var l := Label.new()
	l.text = TEXT
	l.add_theme_font_size_override("font_size", maxi(14, int(AppTheme.base_size * 0.75)))
	add_child(l)
	accessibility_name = TEXT

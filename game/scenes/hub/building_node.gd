class_name BuildingNode
extends Node2D
## One level as a building in the village. State comes from the level list and progress: locked, open, restored (with stars).

signal chosen(level: Dictionary)

const ART: Array = ["building_house", "building_hall", "building_tower", "building_garden"]
const RADIUS: float = 72.0

var level: Dictionary = {}
var state: String = "locked"
var stars: int = 0

var _sprite: Sprite2D
var _label: Label
var _star_row: HBoxContainer
var _lock: Sprite2D


func setup(p_level: Dictionary) -> void:
	level = p_level
	_sprite = Sprite2D.new()
	_sprite.texture = UI.tex("res://assets/own/hub/%s.svg" % ART[(int(level["order"]) - 1) % ART.size()])
	add_child(_sprite)
	_lock = Sprite2D.new()
	_lock.texture = UI.tex("res://assets/own/ui/lock.svg")
	_lock.scale = Vector2(0.6, 0.6)
	add_child(_lock)
	_label = UI.label("Level %d" % int(level["order"]), false)
	_label.position = Vector2(-50, 84)
	_label.size = Vector2(100, 30)
	_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	add_child(_label)
	_star_row = UI.hbox(2)
	_star_row.position = Vector2(-39, 114)
	add_child(_star_row)
	set_state("locked", 0)


func set_state(p_state: String, p_stars: int) -> void:
	state = p_state
	stars = p_stars
	_sprite.modulate = {"locked": Color(0.55, 0.58, 0.6), "open": Color.WHITE, "restored": Color(1.05, 1.05, 0.95)}[state]
	_lock.visible = state == "locked"
	UI.clear_children(_star_row)
	if state == "restored":
		for i in 3:
			var t := TextureRect.new()
			t.texture = UI.tex("res://assets/own/ui/star.svg" if i < stars else "res://assets/own/ui/star_empty.svg")
			t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
			t.custom_minimum_size = Vector2(24, 24)
			_star_row.add_child(t)


func hit(p: Vector2) -> bool:
	return p.distance_to(global_position) <= RADIUS

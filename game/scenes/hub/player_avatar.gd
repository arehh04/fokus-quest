class_name PlayerAvatar
extends Node2D
## The child's avatar. Moves in a straight line to a target inside the walkable rectangle. Movement is play, not decoration,
## so reduced motion does not change it.

const SPEED: float = 280.0
const TINTS: Array = [Color.WHITE, Color("cfe8ff"), Color("ffe0cf"), Color("e3ffcf")]

var walkable: Rect2 = Rect2(60, 60, 1480, 880)
var target: Vector2 = Vector2.ZERO
var _sprite: Sprite2D


func _ready() -> void:
	_sprite = Sprite2D.new()
	_sprite.texture = UI.tex("res://assets/own/hub/avatar.svg")
	_sprite.scale = Vector2(0.9, 0.9)
	add_child(_sprite)
	target = position


func set_avatar(index: int) -> void:
	if _sprite != null:
		_sprite.modulate = TINTS[clampi(index, 0, TINTS.size() - 1)]


func walk_to(p: Vector2) -> void:
	target = Vector2(clampf(p.x, walkable.position.x, walkable.end.x), clampf(p.y, walkable.position.y, walkable.end.y))


func step(delta: float) -> void:
	var d: Vector2 = target - position
	var move: float = SPEED * delta
	position = target if d.length() <= move else position + d.normalized() * move


func nudge(direction: Vector2, delta: float) -> void:
	if direction != Vector2.ZERO:
		walk_to(position + direction.normalized() * SPEED * delta * 2.0)
		step(delta)


func _process(delta: float) -> void:
	step(delta)

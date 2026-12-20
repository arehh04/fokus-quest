class_name NpcNode
extends Node2D
## A villager. Data comes from data/npc/hub_npcs.json; the node holds no text of its own.

const RADIUS: float = 56.0

var npc: Dictionary = {}


func setup(p_npc: Dictionary, art_index: int) -> void:
	npc = p_npc
	var s := Sprite2D.new()
	s.texture = UI.tex("res://assets/own/hub/npc_%d.svg" % (art_index % 3))
	add_child(s)
	var l := UI.label(String(npc["name"]), false)
	l.position = Vector2(-40, 52)
	l.size = Vector2(80, 28)
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	add_child(l)


func hit(p: Vector2) -> bool:
	return p.distance_to(global_position) <= RADIUS

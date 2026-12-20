class_name HubScene
extends Control
## The 2D Faith Village: terrain, one building per level (state from WorldState and Progress), the avatar, NPCs and the level card.
## Growth is visual only and derived from progress; nothing is stored here.

signal play_requested(level: Dictionary)
signal report_requested

const WORLD_ID := "faith-village"
const WORLD_RECT := Rect2(0, 0, 1600, 1000)
const SPOTS: Array = [
	Vector2(260, 780), Vector2(520, 700), Vector2(780, 790), Vector2(1040, 700), Vector2(1300, 780),
	Vector2(1340, 520), Vector2(1080, 440), Vector2(800, 520), Vector2(540, 400), Vector2(300, 300),
]
const NPC_SPOTS: Array = [Vector2(640, 880), Vector2(900, 330), Vector2(180, 560)]

var pack: ContentPack = null
var progress: Dictionary = {}
var avatar: PlayerAvatar = null
var camera: Camera2D = null
var buildings: Array = []
var npcs: Array = []
var dialogue: DialogueBox = null
var card: PanelContainer = null
var hud_label: Label = null
var npc_issues: Array = []

var _world: Node2D
var _card_title: Label
var _card_text: Label
var _card_stars: Label
var _card_play: Button
var _card_level: Dictionary = {}


func setup(p_pack: ContentPack, p_progress: Dictionary, avatar_index: int = 0) -> void:
	pack = p_pack
	progress = p_progress
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	_world = Node2D.new()
	add_child(_world)
	var ground := Polygon2D.new()
	ground.color = Color("9bd6a8")
	ground.polygon = PackedVector2Array([Vector2(0, 0), Vector2(1600, 0), Vector2(1600, 1000), Vector2(0, 1000)])
	_world.add_child(ground)
	var path := Line2D.new()
	path.width = 46.0
	path.default_color = Color("ecd9a8")
	path.joint_mode = Line2D.LINE_JOINT_ROUND
	path.begin_cap_mode = Line2D.LINE_CAP_ROUND
	path.end_cap_mode = Line2D.LINE_CAP_ROUND
	for p in SPOTS:
		path.add_point(p + Vector2(0, 40))
	_world.add_child(path)
	for p in [Vector2(120, 180), Vector2(1450, 160), Vector2(700, 140), Vector2(1480, 880), Vector2(120, 900)]:
		var t := Sprite2D.new()
		t.texture = UI.tex("res://assets/own/hub/tree.svg")
		t.scale = Vector2(1.6, 1.6)
		t.position = p
		_world.add_child(t)
	_build_buildings()
	_build_npcs()
	avatar = PlayerAvatar.new()
	avatar.position = Vector2(520, 880)
	avatar.walkable = Rect2(60, 60, 1480, 880)
	_world.add_child(avatar)
	avatar.set_avatar(avatar_index)
	camera = Camera2D.new()
	camera.limit_left = 0
	camera.limit_top = 0
	camera.limit_right = int(WORLD_RECT.end.x)
	camera.limit_bottom = int(WORLD_RECT.end.y)
	camera.position_smoothing_enabled = not MotionPrefs.reduced
	avatar.add_child(camera)
	_build_ui()
	refresh()


func _build_buildings() -> void:
	var levels: Array = WorldState.levels_for_world(WORLD_ID, pack.levels)
	for l in levels:
		var b := BuildingNode.new()
		b.setup(l)
		b.position = SPOTS[(int(l["order"]) - 1) % SPOTS.size()]
		_world.add_child(b)
		buildings.append(b)


func _build_npcs() -> void:
	var data: Variant = JsonUtil.load_file("res://data/npc/hub_npcs.json")
	npc_issues = ContentValidator.validate_npcs(data, pack.banned_prefixes)
	if not npc_issues.is_empty():
		push_warning("NPC lines rejected: %s" % ", ".join(npc_issues.slice(0, 5)))
		return
	var i: int = 0
	for n in data["npcs"]:
		var node := NpcNode.new()
		node.setup(n, i)
		node.position = NPC_SPOTS[i % NPC_SPOTS.size()]
		_world.add_child(node)
		npcs.append(node)
		i += 1


func _build_ui() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	var top := UI.hbox(12)
	top.position = Vector2(16, 12)
	hud_label = UI.label("", false)
	top.add_child(hud_label)
	top.add_child(PendingBadge.new())
	top.add_child(UI.button("Grown-ups", func() -> void: report_requested.emit(), 160))
	layer.add_child(top)
	card = UI.panel(Color("fffdf5"))
	card.visible = false
	card.position = Vector2(380, 150)
	card.custom_minimum_size = Vector2(520, 0)
	var box := UI.vbox(10)
	_card_title = UI.heading("")
	box.add_child(_card_title)
	_card_text = UI.label("")
	box.add_child(_card_text)
	_card_stars = UI.label("", false)
	box.add_child(_card_stars)
	box.add_child(PendingBadge.new())
	var row := UI.hbox(10)
	_card_play = UI.button("Play", _on_play, 160)
	row.add_child(_card_play)
	row.add_child(UI.button("Close", close_card, 160))
	box.add_child(row)
	card.add_child(box)
	layer.add_child(card)
	dialogue = DialogueBox.new()
	dialogue.position = Vector2(300, 400)
	dialogue.custom_minimum_size = Vector2(620, 0)
	layer.add_child(dialogue)


## Re-reads progress and sets every building's state and the HUD line.
func refresh() -> void:
	var info: Dictionary = WorldState.world_info(pack.world_by_id(WORLD_ID), progress, pack.levels)
	hud_label.text = "XP %d   Village %d of %d   Stars %d" % [int(progress["xp"]), int(info["done"]), info["levels"].size(), int(info["stars"])]
	for b in buildings:
		var l: Dictionary = b.level
		if progress["completed"].has(l["id"]):
			b.set_state("restored", Progress.level_stars(progress, l["id"]))
		elif Progress.is_level_unlocked(progress, l, pack.levels):
			b.set_state("open", 0)
		else:
			b.set_state("locked", 0)


func set_progress(p: Dictionary) -> void:
	progress = p
	refresh()


# ---------------------------------------------------------------- interaction

func _unhandled_input(event: InputEvent) -> void:
	if card.visible or dialogue.visible:
		return
	if event is InputEventMouseButton and event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
		tap_world(get_canvas_transform().affine_inverse() * event.position)
	elif event is InputEventKey and event.pressed and not event.echo and event.keycode in [KEY_ENTER, KEY_KP_ENTER, KEY_SPACE, KEY_E]:
		interact_nearest()


## A tap or click at a world position: a building opens its card, an NPC talks, anything else walks.
func tap_world(p: Vector2) -> void:
	for b in buildings:
		if b.hit(p):
			open_card(b.level)
			return
	for n in npcs:
		if n.hit(p):
			dialogue.open(n.npc)
			return
	avatar.walk_to(p)


func interact_nearest() -> void:
	var best: Node2D = null
	var best_d: float = 140.0
	for n in buildings + npcs:
		var d: float = n.global_position.distance_to(avatar.global_position)
		if d < best_d:
			best_d = d
			best = n
	if best is BuildingNode:
		open_card(best.level)
	elif best is NpcNode:
		dialogue.open(best.npc)


func _physics_process(delta: float) -> void:
	if card == null or card.visible or dialogue.visible:
		return
	var dir := Vector2(
		(1 if Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D) else 0) - (1 if Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_A) else 0),
		(1 if Input.is_key_pressed(KEY_DOWN) or Input.is_key_pressed(KEY_S) else 0) - (1 if Input.is_key_pressed(KEY_UP) or Input.is_key_pressed(KEY_W) else 0))
	avatar.nudge(dir, delta)


func open_card(level: Dictionary) -> void:
	_card_level = level
	var unlocked: bool = Progress.is_level_unlocked(progress, level, pack.levels)
	_card_title.text = "Level %d: %s" % [int(level["order"]), level["title"]]
	_card_text.text = String(level["objective"])
	var stars: int = Progress.level_stars(progress, level["id"])
	_card_stars.text = "Stars: %d of 3" % stars if progress["completed"].has(level["id"]) else ("Ready to play" if unlocked else "Finish the level before this one to open it.")
	_card_play.disabled = not unlocked
	card.visible = true
	_card_play.grab_focus()


func close_card() -> void:
	card.visible = false


func _on_play() -> void:
	if not _card_level.is_empty() and Progress.is_level_unlocked(progress, _card_level, pack.levels):
		card.visible = false
		play_requested.emit(_card_level)

class_name Reward3DViewer
extends Control
## 3D proof (architecture 8): a low-poly gem in a SubViewport capped at 256 px. It updates only while visible and is replaced by
## a flat 2D star when reduced motion is on or when frame times show the device is struggling.

const SIZE_PX: int = 256
const SLOW_FRAME_S: float = 0.05
const SLOW_FRAMES_LIMIT: int = 45

var stars: int = 3
var using_3d: bool = false
var fell_back: bool = false

var _spin: Node3D = null
var _slow_frames: int = 0
var _container: SubViewportContainer = null


func setup(star_count: int) -> void:
	stars = clampi(star_count, 1, 3)


func _ready() -> void:
	custom_minimum_size = Vector2(SIZE_PX, SIZE_PX)
	accessibility_name = "A golden gem showing %d stars" % stars
	if MotionPrefs.reduced:
		_show_flat()
	else:
		_build_3d()


func _build_3d() -> void:
	using_3d = true
	_container = SubViewportContainer.new()
	_container.stretch = true
	_container.custom_minimum_size = Vector2(SIZE_PX, SIZE_PX)
	_container.size = Vector2(SIZE_PX, SIZE_PX)
	var vp := SubViewport.new()
	vp.size = Vector2i(SIZE_PX, SIZE_PX)
	vp.transparent_bg = true
	vp.own_world_3d = true
	vp.render_target_update_mode = SubViewport.UPDATE_WHEN_VISIBLE
	_container.add_child(vp)
	add_child(_container)
	_spin = Node3D.new()
	vp.add_child(_spin)
	var gold := StandardMaterial3D.new()
	gold.albedo_color = Color("f2b84b")
	gold.metallic = 0.3
	gold.roughness = 0.5
	var gem := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.radial_segments = 5
	cyl.rings = 1
	cyl.top_radius = 0.45
	cyl.bottom_radius = 1.0
	cyl.height = 0.7
	gem.mesh = cyl
	gem.material_override = gold
	_spin.add_child(gem)
	for i in stars:
		var s := MeshInstance3D.new()
		var sm := SphereMesh.new()
		sm.radius = 0.16
		sm.height = 0.32
		s.mesh = sm
		s.material_override = gold
		s.position = Vector3((i - (stars - 1) / 2.0) * 0.5, 0.75, 0)
		_spin.add_child(s)
	var cam := Camera3D.new()
	vp.add_child(cam)
	cam.position = Vector3(0, 1.1, 3.2)
	cam.look_at(Vector3(0, 0.2, 0))
	var light := DirectionalLight3D.new()
	vp.add_child(light)
	light.rotation_degrees = Vector3(-45, 30, 0)


func _show_flat() -> void:
	using_3d = false
	if _container != null:
		_container.queue_free()
		_container = null
		_spin = null
	var t := TextureRect.new()
	t.texture = UI.tex("res://assets/own/ui/star.svg")
	t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	t.custom_minimum_size = Vector2(SIZE_PX, SIZE_PX)
	t.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	add_child(t)


func _process(delta: float) -> void:
	if not using_3d or _spin == null:
		return
	if not is_visible_in_tree():
		return
	_spin.rotate_y(0.9 * delta)
	_slow_frames = _slow_frames + 1 if delta > SLOW_FRAME_S else maxi(0, _slow_frames - 1)
	if _slow_frames >= SLOW_FRAMES_LIMIT:
		fell_back = true
		_show_flat()

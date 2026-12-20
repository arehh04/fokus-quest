class_name Audio
extends Node
## Plays short sounds from res://assets/audio/<name>.ogg. Sound is off by default and, on web, stays silent until the first
## user gesture (browsers block audio before it).

var enabled: bool = false
var gesture_seen: bool = false
var _player: AudioStreamPlayer = null


func _ready() -> void:
	_player = AudioStreamPlayer.new()
	add_child(_player)


func _input(event: InputEvent) -> void:
	if not gesture_seen and (event is InputEventMouseButton or event is InputEventScreenTouch or event is InputEventKey):
		gesture_seen = true


func can_play() -> bool:
	return enabled and (gesture_seen or not OS.has_feature("web"))


## Returns true when a sound was started.
func play(sound_name: String) -> bool:
	if not can_play() or _player == null:
		return false
	var path: String = "res://assets/audio/%s.ogg" % sound_name
	if not ResourceLoader.exists(path):
		return false
	_player.stream = load(path)
	_player.play()
	return true

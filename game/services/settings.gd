class_name Settings
extends Node
## Player settings. reduced_motion, sound and avatar sync to the server; text_size is local only because the server's
## settings schema is strict and a text-size key would make a settings_changed event invalid.

signal changed(key: String)

const SYNCED_KEYS: Array = ["reducedMotion", "sound", "avatar"]
const TEXT_SIZES: Array = ["normal", "large"]

var reduced_motion: Variant = null
var sound: bool = false
var avatar: int = 0
var text_size: String = "normal"


func get_value(key: String) -> Variant:
	match key:
		"reducedMotion": return reduced_motion
		"sound": return sound
		"avatar": return avatar
		"textSize": return text_size
	return null


## Returns false (and changes nothing) for an unknown key or a value of the wrong type or range.
func set_value(key: String, value: Variant) -> bool:
	match key:
		"reducedMotion":
			if value != null and typeof(value) != TYPE_BOOL:
				return false
			reduced_motion = value
		"sound":
			if typeof(value) != TYPE_BOOL:
				return false
			sound = value
		"avatar":
			if not JsonUtil.is_int(value) or value < 0 or value > 3:
				return false
			avatar = value
		"textSize":
			if not TEXT_SIZES.has(value):
				return false
			text_size = value
		_:
			return false
	changed.emit(key)
	return true


## Payload of the settings_changed event for a change of `key`, or an empty dictionary for a local-only key.
func event_payload(key: String) -> Dictionary:
	if not SYNCED_KEYS.has(key):
		return {}
	return {"settings": {key: get_value(key)}}


## The three synced settings, in the shape of Progress.settings.
func synced_values() -> Dictionary:
	return {"reducedMotion": reduced_motion, "sound": sound, "avatar": avatar}


## Applies saved values without emitting changed. progress_settings is Progress.settings; local is save.local.
func load_from(progress_settings: Dictionary, local: Dictionary) -> void:
	reduced_motion = progress_settings.get("reducedMotion")
	sound = progress_settings.get("sound", false) == true
	avatar = int(progress_settings.get("avatar", 0))
	var ts: Variant = local.get("textSize", "normal")
	text_size = ts if TEXT_SIZES.has(ts) else "normal"


## null follows the device, which is read on web only.
func effective_reduced_motion(device_prefers_reduced: bool) -> bool:
	if reduced_motion == null:
		return device_prefers_reduced
	return reduced_motion

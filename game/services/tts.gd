class_name Tts
extends Node
## Text to speech through DisplayServer. English only, off by default, a no-op when the device has no voices.

var enabled: bool = false


func speak(text: String) -> bool:
	if not enabled or text.is_empty():
		return false
	var voices: PackedStringArray = DisplayServer.tts_get_voices_for_language("en")
	if voices.is_empty():
		return false
	DisplayServer.tts_stop()
	DisplayServer.tts_speak(text, voices[0])
	return true

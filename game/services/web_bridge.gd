class_name WebBridge
extends Node
## Web only (OS.has_feature("web")): reads the old LocalStorage progress for the one-time legacy import and the browser's
## reduced-motion preference. Everywhere else every function returns the empty value.

const LEGACY_KEY := "fokusquest.progress.v1"


func is_web() -> bool:
	return OS.has_feature("web")


## Parsed legacy payload, or an empty dictionary when there is none or it is not an object.
func read_legacy() -> Dictionary:
	if not is_web():
		return {}
	var text: Variant = JavaScriptBridge.eval("window.localStorage.getItem('%s')" % LEGACY_KEY, true)
	if typeof(text) != TYPE_STRING or String(text).is_empty():
		return {}
	var parsed: Variant = JsonUtil.parse(text)
	return parsed if typeof(parsed) == TYPE_DICTIONARY else {}


func prefers_reduced_motion() -> bool:
	if not is_web():
		return false
	return JavaScriptBridge.eval("window.matchMedia('(prefers-reduced-motion: reduce)').matches", true) == true

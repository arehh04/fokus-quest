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
	# No JavaScriptBridge.eval here: the page CSP has no 'unsafe-eval', so eval throws in the hosted export.
	var win: JavaScriptObject = JavaScriptBridge.get_interface("window")
	var text: Variant = win.localStorage.getItem(LEGACY_KEY)
	if typeof(text) != TYPE_STRING or String(text).is_empty():
		return {}
	var parsed: Variant = JsonUtil.parse(text)
	return parsed if typeof(parsed) == TYPE_DICTIONARY else {}


func prefers_reduced_motion() -> bool:
	if not is_web():
		return false
	var win: JavaScriptObject = JavaScriptBridge.get_interface("window")
	var query: Variant = win.matchMedia("(prefers-reduced-motion: reduce)")
	return query != null and query.matches == true


## The page origin (for example http://localhost:8090). HTTPRequest cannot take a relative URL, so same-origin calls need it.
func origin() -> String:
	if not is_web():
		return ""
	var loc: Variant = JavaScriptBridge.get_interface("location")
	return String(loc.origin) if loc != null else ""

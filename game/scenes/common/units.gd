class_name Units
extends RefCounted
## dp -> virtual pixels (architecture 6.7). The window is 1280x720 with stretch canvas_items and aspect expand, so one virtual
## pixel is `scale` physical pixels with scale = min(win.x / 1280, win.y / 720). Android's 160 dpi is one dp on native; on web a
## dp is a CSS pixel (devicePixelRatio physical pixels). A dp is never smaller than one virtual pixel.

const BASE := Vector2(1280.0, 720.0)

## Tests set this to a Callable returning {web, win: Vector2, dpi, dpr}; empty means read the real window.
static var probe: Callable = Callable()
static var _web_dpr: float = 0.0


static func stretch_scale(win: Vector2) -> float:
	if win.x <= 0.0 or win.y <= 0.0:
		return 1.0
	return minf(win.x / BASE.x, win.y / BASE.y)


## Virtual pixels in one dp for the given environment.
static func dp_px(env: Dictionary) -> float:
	var scale: float = stretch_scale(env["win"])
	if env["web"]:
		return maxf(1.0, float(env["dpr"]) / scale)
	return maxf(1.0, (float(env["dpi"]) / 160.0) / scale)


static func dp(n: float) -> float:
	return dp_px(_env()) * n


static func _env() -> Dictionary:
	if probe.is_valid():
		return probe.call()
	var web: bool = OS.has_feature("web")
	return {"web": web, "win": Vector2(DisplayServer.window_get_size()), "dpi": DisplayServer.screen_get_dpi(), "dpr": _dpr(web)}


static func _dpr(web: bool) -> float:
	if not web:
		return 1.0
	if _web_dpr <= 0.0:
		var v: Variant = JavaScriptBridge.get_interface("window").devicePixelRatio
		_web_dpr = float(v) if (typeof(v) == TYPE_FLOAT or typeof(v) == TYPE_INT) and float(v) > 0.0 else 1.0
	return _web_dpr


## Call on a window resize so the next dp() re-reads the ratio.
static func invalidate() -> void:
	_web_dpr = 0.0

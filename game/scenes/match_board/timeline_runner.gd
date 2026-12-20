class_name TimelineRunner
extends Node
## Plays an ordered list of logical steps on a view (architecture 6.4). One Tween per step, run one after the other.
##
## The view must provide begin_step(step: Dictionary, duration: float) -> Tween (may return null) and sync_to_model() -> int.
## Nothing here, and no tween callback, calls the match engine, the level machine or the event log: the model already holds the
## final state when play() starts, so skipping, interrupting or disabling animation cannot change a result.

signal finished(by_watchdog: bool)

var view: Object = null
var playing: bool = false
var planned: float = 0.0
var elapsed: float = 0.0
## Warnings raised by the watchdog, for tests and the debug log.
var warnings: Array = []
## Mismatches that the last sync_to_model() found (0 when the animation was faithful).
var last_mismatches: int = 0

var _steps: Array = []
var _index: int = 0
var _tween: Tween = null
var _generation: int = 0


func _ready() -> void:
	set_process(false)


## Starts a timeline. Returns false (and does nothing) when one is already running.
## With reduced motion every step has duration 0, so the whole list runs inside this call and `finished` is emitted before it returns.
func play(steps: Array) -> bool:
	if playing:
		return false
	_steps = steps
	_index = 0
	elapsed = 0.0
	planned = MotionPrefs.planned(steps)
	playing = true
	_generation += 1
	set_process(not MotionPrefs.reduced)
	_run()
	return true


func _process(delta: float) -> void:
	advance(delta)


## Watchdog clock. _process feeds it real frame time; tests feed it a fake clock.
func advance(delta: float) -> void:
	if not playing:
		return
	elapsed += delta
	if elapsed > 2.0 * planned + 0.5:
		var msg := "timeline watchdog: %d steps, planned %.2fs, still running after %.2fs" % [_steps.size(), planned, elapsed]
		push_warning(msg)
		warnings.append({"message": msg, "steps": JSON.stringify(_steps)})
		_end(true)


func _run() -> void:
	var gen: int = _generation
	while playing and gen == _generation and _index < _steps.size():
		var step: Dictionary = _steps[_index]
		_index += 1
		var d: float = MotionPrefs.duration(String(step["t"]))
		var tween: Tween = view.begin_step(step, d)
		if tween != null and d > 0.0:
			_tween = tween
			tween.finished.connect(_on_tween_finished.bind(gen), CONNECT_ONE_SHOT)
			return
	if playing and gen == _generation:
		_end(false)


func _on_tween_finished(gen: int) -> void:
	if playing and gen == _generation:
		_run()


func _end(by_watchdog: bool) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = null
	_generation += 1
	playing = false
	set_process(false)
	last_mismatches = view.sync_to_model()
	finished.emit(by_watchdog)

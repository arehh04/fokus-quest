class_name LevelController
extends Node
## Runs one level attempt for the views. All rules live in core (LevelMachine, ClueController, Rewards); this node only
## dispatches. Answers and events are dispatched synchronously at the moment of the input, with the time of that input, and
## never wait for an animation. The only thing that waits is the presentation queue: a change of screen is held back until the
## board timeline has finished (or been skipped or reset by the watchdog). No rule depends on that order.

signal changed
signal shown_stage_changed(stage: String)
## The board changed; the view should play these steps.
signal timeline_requested(steps: Array)
signal round_started
signal feedback(correct: bool, text: String)
signal completed(outcome: Dictionary)

const CATALOG_VERSION_FALLBACK: int = 1

var pack: ContentPack = null
var level: Dictionary = {}
var progress: Dictionary = {}
var events: EventLog = null
## Returns milliseconds. Time.get_ticks_msec in the game, a fake in tests.
var clock: Callable = Callable()
## Called with the new progress when the level reaches Progress.
var commit: Callable = Callable()
var session_levels_done: int = 0

var attempt_id: String = ""
var state: LevelState = null
var clue: ClueController = null
var shown_stage: String = "discover"
var outcome: Dictionary = {}
var board_score: int = 0
## True while a board timeline is playing; the screen change waits for it.
var busy: bool = false
var feedback_text: String = ""

var _committed: bool = false
var _logged_adaptations: int = 0
var _round_stage: String = ""
var _collecting: bool = false
var _collected: Array = []
var _break_trigger: String = "player"


func now() -> int:
	return int(clock.call()) if clock.is_valid() else Time.get_ticks_msec()


func begin(p_pack: ContentPack, p_level: Dictionary, p_progress: Dictionary, p_events: EventLog) -> void:
	pack = p_pack
	level = p_level
	progress = p_progress
	events = p_events
	attempt_id = Uuid.v4()
	state = LevelMachine.init_level(pack, level, FocusAgent.initial_state(), {}, now())
	shown_stage = state.stage
	events.emit("attempt_started", {"attemptId": attempt_id, "levelId": level["id"], "catalogVersion": maxi(1, pack.version)})
	changed.emit()


# ---------------------------------------------------------------- dispatch

func dispatch(action: Dictionary) -> void:
	state = LevelMachine.reduce(state, action)
	_after_dispatch()


func _after_dispatch() -> void:
	while _logged_adaptations < state.adaptations.size():
		var a: Dictionary = state.adaptations[_logged_adaptations]
		_logged_adaptations += 1
		events.emit("adaptation", {"attemptId": attempt_id, "kind": a["kind"], "signal": {}, "reasonKey": a["kind"]})
	if state.stage != _round_stage:
		_round_stage = state.stage
		if (state.stage == "play" or state.stage == "review") and state.plan["activityType"] == "match-board":
			_start_board_round()
	if clue != null and state.simplified and clue.k > 2 and (state.stage == "play" or state.stage == "review") and clue.index < clue.clue_ids.size():
		var extra: Array = clue.set_kinds(2)
		if _collecting:
			_collected.append_array(extra)
		elif not extra.is_empty():
			_request_timeline(extra)
	if state.stage == "progress" and not _committed:
		_commit()
	changed.emit()
	_sync_shown()


func _start_board_round() -> void:
	var cfg: BoardConfig = BoardConfig.from_dict(level["board"], level["playConceptIds"])
	var seed_value: int = ClueController.board_seed(cfg.seed_value, attempt_id, state.stage)
	clue = ClueController.start(cfg, level["playConceptIds"], state.plan["itemIds"], int(state.plan["optionCount"]), seed_value)
	board_score = 0
	if state.simplified:
		clue.set_kinds(2)
	round_started.emit()


func _sync_shown() -> void:
	if state.stage != shown_stage and not busy:
		shown_stage = state.stage
		shown_stage_changed.emit(shown_stage)


## Called by the view when a board timeline has finished (or the watchdog reset it).
func timeline_finished() -> void:
	busy = false
	_sync_shown()


func _request_timeline(steps: Array) -> void:
	if steps.is_empty():
		return
	busy = true
	timeline_requested.emit(steps)


# ---------------------------------------------------------------- input from views

## Any input on the level counts as an interaction (idle clock).
func touch() -> void:
	if state != null:
		dispatch(LevelActions.touch(now()))


func idle_tick() -> void:
	if state != null:
		dispatch(LevelActions.idle_tick(now()))


func next_discover() -> void:
	dispatch(LevelActions.next_discover(now()))


func start_review_or_progress() -> void:
	dispatch(LevelActions.start_review_or_progress(now()))


func finish_activity() -> void:
	dispatch(LevelActions.finish_activity())


## Answer of a quick-tap, match-pair or sort item. `chosen` is the id the child picked (item id, or the group key for sort).
func answer_item(item_id: String, correct: bool, chosen: String = "") -> void:
	var at: int = now()
	var activity: String = state.plan["activityType"]
	var payload: Dictionary = {
		"attemptId": attempt_id, "itemId": item_id, "stage": "review" if state.stage == "review" else "play",
		"activityType": activity, "responseMs": MatchBridge.response_ms(state, at),
	}
	if activity == "sort":
		var group: String = String(pack.concept_by_id(item_id).get("group", ""))
		payload["chosenGroupKey"] = chosen if chosen != "" else (group if correct else ("rukun-iman" if group == "rukun-islam" else "rukun-islam"))
	else:
		payload["chosenItemId"] = chosen if chosen != "" else (item_id if correct else _other_item(item_id))
	events.emit("answer", payload)
	_set_feedback(correct)
	dispatch(LevelActions.answer(item_id, correct, at))


func _other_item(item_id: String) -> String:
	for id in level["playConceptIds"]:
		if id != item_id:
			return id
	return "not-" + item_id


func _set_feedback(correct: bool) -> void:
	var line: Dictionary = Companion.choose_line({"event": "correct" if correct else "try_again", "facts": {}, "locale": "en"}, pack.companion, state.counter)
	feedback_text = line["text"]
	feedback.emit(correct, feedback_text)


## One swap. Ignored while a timeline plays. Resolves the move, dispatches the answer (if the swap was one) and requests the
## timeline, all in this call.
func swap(a: Vector2i, b: Vector2i) -> void:
	if busy or clue == null or (state.stage != "play" and state.stage != "review") or state.plan["activityType"] != "match-board":
		return
	var at: int = now()
	touch()
	var res: Resolution = Resolver.resolve(clue.board, a, b, clue.target_kind())
	var out: ClueOutcome = clue.apply(res)
	var steps: Array = res.steps.duplicate()
	steps.append_array(out.steps)
	board_score = clue.board.score
	_collecting = true
	_collected = []
	if out.answer != null:
		events.emit("answer", MatchBridge.answer_payload(attempt_id, state, out, at))
		_set_feedback(out.answer["correct"])
	for action in MatchBridge.actions_for(out, at):
		dispatch(action)
	_collecting = false
	steps.append_array(_collected)
	_request_timeline(steps)


## The board the view must agree with. Kept after the round ends so the last timeline can still be checked.
func model_board() -> Board:
	return clue.board if clue != null else null


func hints_enabled() -> bool:
	return state != null and state.constraints.get("hintsEnabled", false) == true


## First move that forms the current target, or {} when there is none. Does not touch the RNG.
func hint_move() -> Dictionary:
	if clue == null or not hints_enabled():
		return {}
	touch()
	var m: Variant = HintFinder.first_target_move(clue.board, clue.target_kind())
	return m if m != null else {}


# ---------------------------------------------------------------- breaks

func open_break() -> void:
	_break_trigger = "offered" if state.break_view == "offer" else "player"
	events.emit("break_started", {"attemptId": attempt_id, "trigger": _break_trigger})
	dispatch(LevelActions.open_break(now()))


func keep_playing() -> void:
	events.emit("break_ended", {})
	dispatch(LevelActions.keep_playing(now()))


func keep_resting() -> void:
	dispatch(LevelActions.keep_resting())


func resume() -> void:
	events.emit("break_ended", {})
	dispatch(LevelActions.resume(now()))


# ---------------------------------------------------------------- result

func _commit() -> void:
	_committed = true
	var result: Dictionary = LevelMachine.level_result(state)
	outcome = Rewards.complete_level(progress, level, result, session_levels_done, pack.levels, pack.worlds)
	events.emit("attempt_completed", {"attemptId": attempt_id})
	progress = outcome["progress"]
	if commit.is_valid():
		commit.call(outcome)
	completed.emit(outcome)

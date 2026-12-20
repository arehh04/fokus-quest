class_name LevelMachine
extends RefCounted
## Port of levelMachine.ts: the level orchestrator as a pure reducer over a LevelState. It coordinates the Focus, Companion
## and Quest Director agents through their contracts and holds no decision rules of its own.
##
## Round plans are frozen while a round is in progress. A plan from the AI waits in pending_plan and is used only at a round
## boundary (START_PLAY, START_REVIEW_OR_PROGRESS). Focus constraints are different: fewer options and hints apply to the
## current question at once; the limits for the next round go to the Director and take effect at the next boundary.
##
## Provisional objective (architecture 5, trap 7): the GDScript reducer uses the server's rule, so the evidence holds answered
## Play items only. The TypeScript reducer evaluates over all items; the divergence is recorded in the architecture.


static func _blank_evidence(item_id: String) -> Dictionary:
	return {"itemId": item_id, "firstTryCorrect": false, "eventuallyCorrect": false, "triesInPlay": 0, "triesInReview": 0}


static func missed_items(state: LevelState) -> Array:
	var out: Array = []
	for id in state.level["playConceptIds"]:
		if state.first_try.has(id) and state.first_try[id] == false:
			out.append(id)
	return out


static func first_try_correct_count(state: LevelState) -> int:
	var n: int = 0
	for id in state.first_try:
		if state.first_try[id]:
			n += 1
	return n


static func current_option_count(state: LevelState) -> int:
	return 2 if (state.simplified or int(state.plan["optionCount"]) == 2) else 3


static func coach_line(state: LevelState) -> Dictionary:
	return state.coach["line"] if not state.coach.is_empty() else {}


## Review uses match-the-pair only when the frozen review plan says so and there are two or more items.
static func review_uses_match(state: LevelState) -> bool:
	return state.plan["activityType"] == "match-pair" and state.plan["itemIds"].size() >= 2


## The objective as the server computes it: over items with at least one Play answer.
static func objective_result(state: LevelState) -> Dictionary:
	var items: Array = []
	for id in state.evidence:
		if int(state.evidence[id]["triesInPlay"]) > 0:
			items.append(state.evidence[id])
	var rule: Dictionary = state.level.get("objectiveRule", {"type": "all_items_eventually_correct"})
	return Objectives.evaluate(rule, {"items": items})


## Inputs the client sends to the server for the level result: {firstTryCorrect, total, objectiveMet, neededReview}.
static func level_result(state: LevelState) -> Dictionary:
	return {
		"firstTryCorrect": first_try_correct_count(state),
		"total": state.level["playConceptIds"].size(),
		"objectiveMet": objective_result(state)["met"],
		"neededReview": not missed_items(state).is_empty(),
	}


static func play_input(state: LevelState) -> Dictionary:
	return QuestDirector.director_input_for(state.pack, state.level["id"], "play", state.stats, state.constraints, "demo")


## Review revisits only the items missed in Play, so the pool is the missed items and the minimum length is 1.
static func review_input(state: LevelState) -> Dictionary:
	var base: Dictionary = QuestDirector.director_input_for(state.pack, state.level["id"], "review", {}, state.constraints, "demo")
	var missed: Array = missed_items(state)
	var items: Array = []
	for i in base["items"]:
		if missed.has(i["itemId"]):
			var ev: Dictionary = state.evidence.get(i["itemId"], {})
			items.append({"itemId": i["itemId"], "firstTryRate": 0, "attempts": int(ev.get("triesInPlay", 0)), "lastCorrect": false})
	base["stage"] = "review"
	base["items"] = items
	base["minItems"] = mini(1, items.size())
	base["maxItems"] = maxi(1, items.size())
	return base


static func _coach_line_for(pack: ContentPack, kind: String, counter: int) -> Dictionary:
	var event: String = ""
	var facts: Dictionary = {}
	match kind:
		"nudge":
			event = "adapted"
			facts = {"adaptation": "gentle-nudge"}
		"simplified":
			event = "adapted"
			facts = {"adaptation": "simplify-choices"}
		"break":
			event = "break_offer"
		"resume":
			event = "resume"
		"review":
			event = "review_start"
		"levelComplete":
			event = "level_complete"
	return Companion.choose_line({"event": event, "facts": facts, "locale": "en"}, pack.companion, counter)


## Mutates `state` (a copy owned by the caller of reduce).
static func _with_coach(state: LevelState, kind: String) -> void:
	state.coach = {"line": _coach_line_for(state.pack, kind, state.counter), "kind": kind}
	state.coach_seq += 1


static func _plan_at_boundary(state: LevelState, input: Dictionary) -> Dictionary:
	if not state.pending_plan.is_empty() and state.pending_plan["stage"] == input["stage"]:
		var valid: Dictionary = QuestDirector.validate_plan(state.pending_plan["plan"], input)
		if not valid.is_empty():
			return valid
	return QuestDirector.plan_deterministic(input)


## stats: {itemId: {firstTryRate, attempts, lastCorrect}} from earlier attempts (may be empty).
static func init_level(pack: ContentPack, level: Dictionary, focus_state: Dictionary, stats: Dictionary, now: int) -> LevelState:
	var s := LevelState.new()
	s.level = level
	s.pack = pack
	s.focus = FocusAgent.start_level(focus_state, level["id"])
	s.constraints = FocusAgent.constraints_from_state(s.focus)
	s.director_input = QuestDirector.director_input_for(pack, level["id"], "play", stats, s.constraints, "demo")
	s.plan = QuestDirector.plan_deterministic(s.director_input)
	s.stats = stats
	s.question_start_at = now
	s.last_interaction_at = now
	return s


static func _apply_focus(state: LevelState, now: int) -> LevelState:
	var signals: Dictionary = {
		"responseTimesMs": state.response_times,
		"consecutiveIncorrect": state.consecutive_incorrect,
		"msSinceLastInteraction": now - state.last_interaction_at,
		"currentActivity": state.plan["activityType"] if state.stage == "review" else state.level["playType"],
	}
	var res: Dictionary = FocusAgent.decide(signals, state.focus)

	# The gentle nudge is handled here: it may show again after the child interacts, and it does not count against the cap.
	var nudge_from_decide: int = 0
	var applied: Array = []
	for a in res["adaptations"]:
		if a["kind"] == "gentle-nudge":
			nudge_from_decide += 1
		else:
			applied.append(a)
	var focus: Dictionary = res["nextState"].duplicate(true)
	var kinds: Array = []
	for k in focus["appliedKinds"]:
		if k != "gentle-nudge":
			kinds.append(k)
	focus["appliedKinds"] = kinds
	focus["adaptationsThisLevel"] = int(focus["adaptationsThisLevel"]) - nudge_from_decide
	focus["sessionAdaptations"] = int(focus["sessionAdaptations"]) - nudge_from_decide

	# Next-round limits stay once set. decide recomputes them from the latest signals only.
	var constraints: Dictionary = res["constraints"].duplicate(true)
	if not constraints.has("maxItemsNextRound") and state.constraints.has("maxItemsNextRound"):
		constraints["maxItemsNextRound"] = state.constraints["maxItemsNextRound"]
	if not constraints.has("nextActivityType") and state.constraints.has("nextActivityType"):
		constraints["nextActivityType"] = state.constraints["nextActivityType"]

	var nudge_adaptation: Dictionary = {}
	if not state.nudge:
		for a in FocusAgent.evaluate(signals):
			if a["kind"] == "gentle-nudge":
				nudge_adaptation = a
				break
	var changed: bool = constraints != state.constraints
	if applied.is_empty() and nudge_adaptation.is_empty() and not changed:
		return state

	var next: LevelState = state.duplicate_state()
	next.focus = focus
	next.constraints = constraints
	if not nudge_adaptation.is_empty():
		next.nudge = true
		next.adaptations.append(nudge_adaptation)
		_with_coach(next, "nudge")
	for a in applied:
		next.adaptations.append(a)
		if a["kind"] == "simplify-choices":
			next.simplified = true
			_with_coach(next, "simplified")
		elif a["kind"] == "offer-break" and next.break_view == "":
			next.break_view = "offer"
	return next


static func _start_play(state: LevelState, now: int) -> LevelState:
	if state.stage != "discover":
		return state
	var s: LevelState = state.duplicate_state()
	var input: Dictionary = play_input(s)
	s.stage = "play"
	s.plan = _plan_at_boundary(s, input)
	s.director_input = input
	s.pending_plan = {}
	s.question_start_at = now
	s.last_interaction_at = now
	return s


## Returns the next state. Unknown actions and actions in the wrong stage return the state unchanged.
static func reduce(state: LevelState, action: Dictionary) -> LevelState:
	match action.get("type", ""):
		"NEXT_DISCOVER":
			if state.stage != "discover":
				return state
			var total: int = state.level["discoverConceptIds"].size()
			if state.level["discoverStyle"] == "cards" and state.discover_index < total - 1:
				var s: LevelState = state.duplicate_state()
				s.discover_index += 1
				return s
			return _start_play(state, int(action["now"]))

		"START_PLAY":
			return _start_play(state, int(action["now"]))

		"ANSWER":
			if state.stage != "play" and state.stage != "review":
				return state
			var item_id: String = action["itemId"]
			var correct: bool = action["correct"]
			var at: int = int(action["at"])
			var s: LevelState = state.duplicate_state()
			var ev: Dictionary = s.evidence.get(item_id, _blank_evidence(item_id))
			if s.stage == "review":
				ev["triesInReview"] = int(ev["triesInReview"]) + 1
			else:
				if int(ev["triesInPlay"]) == 0:
					ev["firstTryCorrect"] = correct
				ev["triesInPlay"] = int(ev["triesInPlay"]) + 1
			if correct:
				ev["eventuallyCorrect"] = true
			s.evidence[item_id] = ev
			if s.stage == "play" and not s.first_try.has(item_id):
				s.first_try[item_id] = correct
			s.counter += 1
			s.consecutive_incorrect = 0 if correct else s.consecutive_incorrect + 1
			if correct:
				s.response_times.append(at - s.question_start_at)
				s.question_start_at = at
			s.last_interaction_at = at
			return _apply_focus(s, at)

		"IDLE_TICK":
			if (state.stage != "play" and state.stage != "review") or state.break_view != "":
				return state
			return _apply_focus(state, int(action["now"]))

		"TOUCH":
			var s: LevelState = state.duplicate_state()
			s.last_interaction_at = int(action["now"])
			s.nudge = false
			return s

		"FINISH_ACTIVITY":
			if state.stage == "play":
				var s: LevelState = state.duplicate_state()
				s.stage = "understand"
				return s
			if state.stage == "review":
				var s: LevelState = state.duplicate_state()
				s.stage = "progress"
				_with_coach(s, "levelComplete")
				return s
			return state

		"START_REVIEW_OR_PROGRESS":
			if state.stage != "understand":
				return state
			var s: LevelState = state.duplicate_state()
			if missed_items(s).is_empty():
				s.stage = "progress"
				s.pending_plan = {}
				_with_coach(s, "levelComplete")
				return s
			var input: Dictionary = review_input(s)
			s.stage = "review"
			s.plan = _plan_at_boundary(s, input)
			s.director_input = input
			s.pending_plan = {}
			s.consecutive_incorrect = 0
			s.question_start_at = int(action["now"])
			s.last_interaction_at = int(action["now"])
			_with_coach(s, "review")
			return s

		"PLAN_ARRIVED":
			var input: Dictionary = action["input"] if action.has("input") else state.director_input
			var valid: Dictionary = QuestDirector.validate_plan(action.get("plan"), input)
			if valid.is_empty():
				return state
			var s: LevelState = state.duplicate_state()
			s.pending_plan = {"plan": valid, "stage": input["stage"]}
			return s

		"OPEN_BREAK":
			var s: LevelState = state.duplicate_state()
			s.break_view = "rest"
			s.resting_longer = false
			_with_coach(s, "break")
			return s

		"KEEP_PLAYING":
			var s: LevelState = state.duplicate_state()
			s.break_view = ""
			s.last_interaction_at = int(action["now"])
			s.question_start_at = int(action["now"])
			return s

		"KEEP_RESTING":
			var s: LevelState = state.duplicate_state()
			s.resting_longer = true
			return s

		"RESUME":
			var s: LevelState = state.duplicate_state()
			s.break_view = ""
			s.simplified = true
			s.last_interaction_at = int(action["now"])
			s.question_start_at = int(action["now"])
			s.consecutive_incorrect = 0
			_with_coach(s, "resume")
			return s
	return state

class_name LevelState
extends RefCounted
## State of one level attempt. LevelMachine.reduce never mutates its input; it works on duplicate_state().
## Plans, evidence and focus state are plain Dictionaries with the TypeScript field names.

## Level dictionary from the content pack (shared, never changed).
var level: Dictionary = {}
var pack: ContentPack = null
## "discover", "play", "understand", "review" or "progress".
var stage: String = "discover"
var discover_index: int = 0
## Plan of the current round. Frozen while the round is in progress.
var plan: Dictionary = {}
## The Director input that produced `plan`. AI plans are validated against it.
var director_input: Dictionary = {}
## A valid AI plan that arrived mid-round, {plan, stage}; empty when none.
var pending_plan: Dictionary = {}
var stats: Dictionary = {}
## itemId -> {itemId, firstTryCorrect, eventuallyCorrect, triesInPlay, triesInReview}
var evidence: Dictionary = {}
## itemId -> bool, the first Play answer per item.
var first_try: Dictionary = {}
var consecutive_incorrect: int = 0
var response_times: Array = []
## Number of answers so far. Seeds companion line choice.
var counter: int = 0
var question_start_at: int = 0
var last_interaction_at: int = 0
var focus: Dictionary = {}
var constraints: Dictionary = {}
## Fewer options are shown. Set by the Focus Agent or after a break.
var simplified: bool = false
var nudge: bool = false
## "" (none), "offer" or "rest".
var break_view: String = ""
var resting_longer: bool = false
## {line, kind} or empty.
var coach: Dictionary = {}
var coach_seq: int = 0
## Adaptations applied so far, for the session log. Append only.
var adaptations: Array = []


func duplicate_state() -> LevelState:
	var s := LevelState.new()
	s.level = level
	s.pack = pack
	s.stage = stage
	s.discover_index = discover_index
	s.plan = plan.duplicate(true)
	s.director_input = director_input
	s.pending_plan = pending_plan.duplicate(true)
	s.stats = stats
	s.evidence = evidence.duplicate(true)
	s.first_try = first_try.duplicate(true)
	s.consecutive_incorrect = consecutive_incorrect
	s.response_times = response_times.duplicate()
	s.counter = counter
	s.question_start_at = question_start_at
	s.last_interaction_at = last_interaction_at
	s.focus = focus.duplicate(true)
	s.constraints = constraints.duplicate(true)
	s.simplified = simplified
	s.nudge = nudge
	s.break_view = break_view
	s.resting_longer = resting_longer
	s.coach = coach.duplicate(true)
	s.coach_seq = coach_seq
	s.adaptations = adaptations.duplicate(true)
	return s


## Same data as the snapshot in level_machine.json (field names as in the vectors), for tests and the debug hook.
func to_snapshot() -> Dictionary:
	var kinds: Array = []
	for a in adaptations:
		kinds.append(a["kind"])
	var sorted_evidence: Dictionary = {}
	var ids: Array = evidence.keys()
	ids.sort()
	for id in ids:
		sorted_evidence[id] = evidence[id]
	return {
		"stage": stage, "discoverIndex": discover_index, "plan": plan, "evidence": sorted_evidence, "firstTry": first_try,
		"consecutiveIncorrect": consecutive_incorrect, "responseTimes": response_times, "counter": counter,
		"simplified": simplified, "nudge": nudge, "breakView": break_view if break_view != "" else null,
		"restingLonger": resting_longer, "coachKey": coach["line"]["key"] if not coach.is_empty() else null,
		"coachKind": coach["kind"] if not coach.is_empty() else null, "coachSeq": coach_seq,
		"pendingPlan": pending_plan if not pending_plan.is_empty() else null, "adaptations": kinds,
		"constraints": constraints, "focus": focus, "serverObjective": LevelMachine.objective_result(self),
	}

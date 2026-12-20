class_name ClueController
extends RefCounted
## Owns the clue list and the current target of one board round. Synchronous and pure: apply() turns a Resolution into
## a ClueOutcome at once. It has no dependency on core/level and never waits for animation.

var board: Board = null
var config: BoardConfig = null
## Concept ids of the level in kind order (playConceptIds).
var play_ids: Array = []
var clue_ids: Array = []
var index: int = 0
var k: int = 2
var max_k: int = 2


## Seed of one board: config seed XOR stableHash(attemptId + ':' + stage).
static func board_seed(config_seed: int, attempt_id: String, stage: String) -> int:
	return config_seed ^ StableHash.of(attempt_id + ":" + stage)


## k = min(optionCount, maxConceptKinds, level concepts), never below 2.
static func start(cfg: BoardConfig, play_concept_ids: Array, clues: Array, option_count: int, seed_value: int) -> ClueController:
	var cc := ClueController.new()
	cc.config = cfg
	cc.play_ids = play_concept_ids
	cc.clue_ids = clues
	cc.max_k = maxi(2, mini(mini(option_count, cfg.max_concept_kinds), play_concept_ids.size()))
	cc.k = cc.max_k
	var target: int = cc.target_kind()
	cc.board = Generator.generate(cfg, cc.palette_for(target), seed_value, target)
	return cc


func current_clue_id() -> String:
	return clue_ids[index] if index < clue_ids.size() else ""


## Kind of the current clue, or -1 when the round is finished.
func target_kind() -> int:
	return play_ids.find(current_clue_id()) if index < clue_ids.size() else -1


## Target plus k - 1 distractors, distractors ordered by stableHash(target_id + other_id). Sorted ascending.
func palette_for(target: int) -> PackedInt32Array:
	var target_id: String = play_ids[target]
	var others: Array = []
	for i in play_ids.size():
		if i != target:
			others.append(i)
	others = StableSort.sort_by(others, func(i: int) -> int: return StableHash.of(target_id + play_ids[i]))
	var kinds: Array = [target]
	for n in range(mini(k - 1, others.size())):
		kinds.append(others[n])
	kinds.sort()
	return PackedInt32Array(kinds)


## Adopts resolution.board. Runs the single target-aware reshuffle (I3) after every valid resolution.
func apply(resolution: Resolution) -> ClueOutcome:
	var out := ClueOutcome.new()
	if not resolution.valid:
		return out
	board = resolution.board
	var correct_now: bool = false
	if resolution.answer != null:
		var item_id: String = current_clue_id()
		correct_now = resolution.answer["correct"]
		var chosen: String = item_id if correct_now else board.tokens[resolution.answer["concept_kind"]]
		out.answer = {"item_id": item_id, "correct": correct_now, "chosen_item_id": chosen}
	if correct_now:
		index += 1
		if index >= clue_ids.size():
			out.finished = true
			return out
		out.clue_changed = true
		out.steps.append(Steps.clue(current_clue_id()))
		out.steps.append_array(board.retheme(palette_for(target_kind())))
	out.steps.append_array(Reshuffle.fix(board, board.rng, target_kind()))
	return out


## Simplify-choices: change the number of concept kinds, retheme, then the single I3 check. Returns the steps.
func set_kinds(new_k: int) -> Array:
	k = maxi(2, mini(new_k, max_k))
	if index >= clue_ids.size():
		return []
	var steps: Array = board.retheme(palette_for(target_kind()))
	steps.append_array(Reshuffle.fix(board, board.rng, target_kind()))
	return steps

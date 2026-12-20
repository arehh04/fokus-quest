class_name MatchBridge
extends RefCounted
## Thin glue from ClueController outputs to LevelMachine actions and to the `answer` event payload. Pure functions; the view
## layer calls them synchronously in the same moment as the swap and never waits for animation (architecture 6.3).

## Longest response time the server accepts as a sane value (one hour).
const MAX_RESPONSE_MS: int = 3600000


## Actions for one ClueOutcome, in dispatch order: ANSWER (when the swap answered), then FINISH_ACTIVITY when the round ended.
## An invalid swap or a filler-only swap gives no action at all, so the wrong streak, evidence and Focus counters stay as they are.
static func actions_for(outcome: ClueOutcome, at_ms: int) -> Array:
	var out: Array = []
	if outcome.answer != null:
		out.append(LevelActions.answer(outcome.answer["item_id"], outcome.answer["correct"], at_ms))
	if outcome.finished:
		out.append(LevelActions.finish_activity())
	return out


## Milliseconds since the previous answer or the round start, both model events. Clamped to 0..MAX_RESPONSE_MS.
static func response_ms(state: LevelState, at_ms: int) -> int:
	return clampi(at_ms - state.question_start_at, 0, MAX_RESPONSE_MS)


## Payload of the `answer` event for a board answer. chosenItemId is what the server grades; the board score is never sent.
## Call it with the state from before the ANSWER action was reduced, so response_ms sees the previous answer time.
static func answer_payload(attempt_id: String, state: LevelState, outcome: ClueOutcome, at_ms: int) -> Dictionary:
	return {
		"attemptId": attempt_id,
		"itemId": outcome.answer["item_id"],
		"stage": "review" if state.stage == "review" else "play",
		"activityType": "match-board",
		"chosenItemId": outcome.answer["chosen_item_id"],
		"responseMs": response_ms(state, at_ms),
	}

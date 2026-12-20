class_name ClueOutcome
extends RefCounted
## Logical result of one Resolution for the level layer. Plain data, no dependency on core/level.

## null, or {item_id: String, correct: bool, chosen_item_id: String}
var answer: Variant = null
var clue_changed: bool = false
var finished: bool = false
## Steps to append to the Resolution steps: clue, retheme, reshuffle.
var steps: Array = []

class_name Resolution
extends RefCounted
## Result of one swap attempt. Contains no field that feeds stars or XP.

var valid: bool = false
var reason: String = ""
var steps: Array = []
## null, or {correct: bool, concept_kind: int} decided from wave 1 only.
var answer: Variant = null
var score_delta: int = 0
var board: Board = null


func steps_json() -> String:
	return JSON.stringify(steps)

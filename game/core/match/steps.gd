class_name Steps
extends RefCounted
## Logical resolution steps. Every step is a Dictionary with a "t" field. Cells are row-major indexes.


static func swap(a: int, b: int) -> Dictionary:
	return {"t": "swap", "a": a, "b": b}


static func reject(a: int, b: int) -> Dictionary:
	return {"t": "reject", "a": a, "b": b}


static func clear(cells: Array, kind: int, wave: int) -> Dictionary:
	return {"t": "clear", "cells": cells, "kind": kind, "wave": wave}


static func answer(correct: bool, concept_id: String) -> Dictionary:
	return {"t": "answer", "correct": correct, "concept_id": concept_id}


static func special_fire(cell: int, cells: Array) -> Dictionary:
	return {"t": "special_fire", "cell": cell, "cells": cells}


static func unlock(cells: Array) -> Dictionary:
	return {"t": "unlock", "cells": cells}


static func special_spawn(cell: int, special: int, kind: int) -> Dictionary:
	return {"t": "special_spawn", "cell": cell, "special": special, "kind": kind}


static func fall(moves: Array) -> Dictionary:
	return {"t": "fall", "moves": moves}


static func spawn(tiles: Array) -> Dictionary:
	return {"t": "spawn", "tiles": tiles}


static func score(delta: int, total: int, wave: int) -> Dictionary:
	return {"t": "score", "delta": delta, "total": total, "wave": wave}


static func reshuffle(moves: Array) -> Dictionary:
	return {"t": "reshuffle", "moves": moves}


static func clue(concept_id: String) -> Dictionary:
	return {"t": "clue", "concept_id": concept_id}


static func retheme(changes: Array) -> Dictionary:
	return {"t": "retheme", "changes": changes}

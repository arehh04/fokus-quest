class_name Rewards
extends RefCounted
## Port of starsFor and completeLevel. Stars reflect learning, never speed; XP only grows; best stars are kept.
## The client result is provisional; the server recomputes rewards from the raw events.


## result: {firstTryCorrect, total, objectiveMet, neededReview}. level: needs "noReviewStar" (optional).
static func stars_for(result: Dictionary, level: Dictionary) -> int:
	var met: bool = result["objectiveMet"]
	var no_review: bool = level.get("noReviewStar", false) == true and met and not result["neededReview"]
	return 1 + (1 if met else 0) + (1 if no_review else 0)


## Returns {progress, xpGained, streakBonus, starsEarned, firstCompletion, unlockedLevelId, revealWorldId}.
static func complete_level(p: Dictionary, level: Dictionary, result: Dictionary, session_levels_done_before: int, levels: Array, worlds: Array) -> Dictionary:
	var level_id: String = level["id"]
	var first: bool = not p["completed"].has(level_id)
	var earned: int = stars_for(result, level)
	var best: int = maxi(int(p["stars"].get(level_id, 0)), earned)
	var streak_bonus: int = mini(5 * session_levels_done_before, 15) if first else 0
	var xp_gained: int = (20 + 5 * int(result["firstTryCorrect"]) + streak_bonus) if first else 5

	var completed: Array = p["completed"].duplicate()
	if first:
		completed.append(level_id)
	var unlocked: Variant = null
	if first:
		for l in levels:
			if l["worldId"] == level["worldId"] and int(l["order"]) == int(level["order"]) + 1:
				unlocked = l["id"]
				break

	var reveal_world: Variant = null
	var revealed: Array = p["revealed"].duplicate()
	var pending: Variant = p["pendingReveal"]
	if first:
		for w in worlds:
			if w.get("revealedBy", "") == level_id and not p["revealed"].has(w["id"]):
				reveal_world = w["id"]
				revealed.append(w["id"])
				pending = w["id"]
				break

	var stars: Dictionary = p["stars"].duplicate()
	stars[level_id] = best
	var next: Dictionary = p.duplicate(true)
	next["xp"] = int(p["xp"]) + xp_gained
	next["stars"] = stars
	next["completed"] = completed
	next["revealed"] = revealed
	next["pendingReveal"] = pending
	return {
		"progress": next, "xpGained": xp_gained, "streakBonus": streak_bonus, "starsEarned": earned,
		"firstCompletion": first, "unlockedLevelId": unlocked, "revealWorldId": reveal_world,
	}

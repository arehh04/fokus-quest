class_name Objectives
extends RefCounted
## Port of evaluateObjective (packages/shared/src/rules/objectives.ts). Evidence only; response time is never an input.
## rule: {type, ...}. evidence: {items: [{itemId, firstTryCorrect, eventuallyCorrect, triesInPlay, triesInReview}]}.
## Result: {met: bool, reasons: Array[String]}.

const EPSILON: float = 1e-9
const MAX_DEPTH: int = 4


static func _result(met: bool, reasons: Array) -> Dictionary:
	return {"met": met, "reasons": reasons}


## Port of toFixed(2) for the values that occur here (ratios of at most a few dozen items, thresholds with two decimals).
static func _fixed2(x: float) -> String:
	return "%.2f" % x


static func evaluate(rule: Dictionary, evidence: Dictionary) -> Dictionary:
	var items: Array = evidence.get("items", [])
	match rule.get("type", ""):
		"all_items_eventually_correct":
			if items.is_empty():
				return _result(false, ["no_items"])
			var missing: Array = []
			for i in items:
				if not i["eventuallyCorrect"]:
					missing.append("not_correct:%s" % i["itemId"])
			return _result(missing.is_empty(), missing)
		"min_first_try_ratio":
			if items.is_empty():
				return _result(false, ["no_items"])
			var firsts: int = 0
			for i in items:
				if i["firstTryCorrect"]:
					firsts += 1
			var ratio: float = float(firsts) / float(items.size())
			var need: float = float(rule["min"])
			if ratio + EPSILON >= need:
				return _result(true, [])
			return _result(false, ["first_try_ratio:%s<%s" % [_fixed2(ratio), _fixed2(need)]])
		"max_tries_per_item":
			if items.is_empty():
				return _result(false, ["no_items"])
			var over: Array = []
			for i in items:
				if int(i["triesInPlay"]) > int(rule["max"]):
					over.append("too_many_tries:%s" % i["itemId"])
			return _result(over.is_empty(), over)
		"all_of":
			var met: bool = true
			var reasons: Array = []
			for r in rule["rules"]:
				var res: Dictionary = evaluate(r, evidence)
				met = met and res["met"]
				reasons.append_array(res["reasons"])
			return _result(met, reasons)
	return _result(false, ["unknown_rule"])


## True when the rule tree is well formed and at most MAX_DEPTH deep (used by ContentValidator).
static func is_valid_rule(rule: Variant, depth: int = 1) -> bool:
	if typeof(rule) != TYPE_DICTIONARY or depth > MAX_DEPTH:
		return false
	var t: Variant = rule.get("type", null)
	match t:
		"all_items_eventually_correct":
			return rule.size() == 1
		"min_first_try_ratio":
			return rule.size() == 2 and JsonUtil.is_number(rule.get("min")) and float(rule["min"]) >= 0.0 and float(rule["min"]) <= 1.0
		"max_tries_per_item":
			return rule.size() == 2 and JsonUtil.is_int(rule.get("max")) and int(rule["max"]) > 0
		"all_of":
			if rule.size() != 2 or typeof(rule.get("rules")) != TYPE_ARRAY or rule["rules"].is_empty():
				return false
			for r in rule["rules"]:
				if not is_valid_rule(r, depth + 1):
					return false
			return true
	return false

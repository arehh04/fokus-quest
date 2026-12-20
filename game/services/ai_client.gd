class_name AiClient
extends Node
## Companion re-wording and quest-plan calls through the server's AI gateway. The client holds no model, key or provider URL.
## Every call is fire-and-forget with a hard timeout. A failure leaves the catalog line or the deterministic plan in force.
## No player id, session id or lesson text is ever sent.

const TIMEOUT_S: float = 3.0
const MAX_LINE: int = 140

var api: ApiClient = null
var _cache: Dictionary = {}


## Asks the server to re-word catalog line `key`. The answer goes to the cache and is used the next time the key is shown.
## Do not await this from gameplay.
func prefetch_line(key: String, event: String) -> void:
	var res: ApiResult = await api.post("/api/v1/ai/companion", {"key": key, "event": event}, TIMEOUT_S)
	if not res.ok or typeof(res.body) != TYPE_DICTIONARY:
		return
	var text: Variant = res.body.get("text")
	if res.body.get("source") != "llm" or typeof(text) != TYPE_STRING:
		return
	var t: String = String(text).strip_edges()
	if t.is_empty() or t.length() > MAX_LINE:
		return
	_cache[key] = t


## The re-worded text for `key`, or "" when there is none.
func cached_line(key: String) -> String:
	return _cache.get(key, "")


## Asks for an AI plan. Returns the plan dictionary, or an empty dictionary when the call failed, answered with anything but a
## well-formed plan, or the server used its own fallback (source other than "llm"). The reducer validates it again.
## stats: {itemId: {firstTryRate, attempts, lastCorrect}}. constraints: the Focus constraints of the level.
func request_plan(level_id: String, stage: String, stats: Dictionary, constraints: Dictionary) -> Dictionary:
	var list: Array = []
	for id in stats:
		list.append({
			"itemId": id, "firstTryRate": stats[id]["firstTryRate"], "attempts": stats[id]["attempts"],
			"lastCorrect": stats[id]["lastCorrect"],
		})
	var body: Dictionary = {"levelId": level_id, "stage": stage, "stats": list, "constraints": constraints}
	var res: ApiResult = await api.post("/api/v1/ai/quest-plan", body, TIMEOUT_S)
	if not res.ok or typeof(res.body) != TYPE_DICTIONARY:
		push_warning("quest plan dropped: no usable answer")
		return {}
	if res.body.get("source") != "llm" or typeof(res.body.get("plan")) != TYPE_DICTIONARY:
		return {}
	return res.body["plan"]

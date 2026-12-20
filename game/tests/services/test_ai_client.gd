extends GutTest
## AC-5/AC-26: AI calls never block play and always have a deterministic fallback.

var server: FakeServer
var ai: AiClient
var pack: ContentPack = Vectors.pack()

const GOOD_PLAN := {"activityType": "match-board", "itemIds": ["solat", "zakat", "haji"], "optionCount": 3, "reasonKey": "all_items"}


func before_each() -> void:
	server = FakeServer.new()
	var api: ApiClient = autofree(ApiClient.new())
	api.transport = server.transport
	ai = autofree(AiClient.new())
	ai.api = api


func _answer(body: Variant, ok: bool = true, status: int = 200) -> void:
	server.override = func(url: String, _b: Variant) -> Variant:
		return ApiResult.make(ok, status, body) if url.contains("/ai/") else null


func _play_level(level_id: String) -> LevelState:
	var s: LevelState = LevelMachine.init_level(pack, pack.level_by_id(level_id), FocusAgent.initial_state(), {}, 0)
	return LevelMachine.reduce(s, LevelActions.start_play(1000))


func test_prefetch_caches_only_llm_text() -> void:
	_answer({"key": "correct.1", "text": "Nice work, friend!", "source": "llm"})
	await ai.prefetch_line("correct.1", "correct")
	assert_eq(ai.cached_line("correct.1"), "Nice work, friend!")
	assert_eq(ai.cached_line("correct.2"), "", "nothing cached for other keys")
	var body: Dictionary = server.calls[0]["body"]
	assert_eq(body, {"key": "correct.1", "event": "correct"}, "no player id, session id or lesson text")
	assert_eq(server.calls[0]["timeout"], 3.0)


func test_prefetch_ignores_bad_answers() -> void:
	for answer in [{"key": "k", "text": "Catalog text", "source": "catalog"}, {"key": "k", "text": "", "source": "llm"}, {"key": "k", "text": 5, "source": "llm"}, {"key": "k", "text": "x".repeat(141), "source": "llm"}, "junk", null]:
		_answer(answer)
		await ai.prefetch_line("k", "correct")
		assert_eq(ai.cached_line("k"), "")
	_answer({"error": {"code": "X"}}, false, 500)
	await ai.prefetch_line("k", "correct")
	assert_eq(ai.cached_line("k"), "")


func test_request_plan_returns_an_llm_plan() -> void:
	_answer({"plan": GOOD_PLAN, "source": "llm"})
	var plan: Dictionary = await ai.request_plan("faith-village-6", "play", {"solat": {"firstTryRate": 0.5, "attempts": 2, "lastCorrect": true}}, {"maxOptions": 3, "hintsEnabled": false, "breakOffered": false})
	assert_eq(plan, GOOD_PLAN)
	var body: Dictionary = server.calls[0]["body"]
	assert_false(body.has("playerId") or body.has("sessionId"))
	assert_eq(body["stats"], [{"itemId": "solat", "firstTryRate": 0.5, "attempts": 2, "lastCorrect": true}])
	assert_eq(server.calls[0]["timeout"], 3.0)


func test_request_plan_drops_fallback_and_failures() -> void:
	var c: Dictionary = {"maxOptions": 3, "hintsEnabled": false, "breakOffered": false}
	_answer({"plan": GOOD_PLAN, "source": "fallback"})
	assert_eq(await ai.request_plan("faith-village-6", "play", {}, c), {}, "the server's own fallback is not used")
	_answer({"plan": "text", "source": "llm"})
	assert_eq(await ai.request_plan("faith-village-6", "play", {}, c), {})
	_answer(null, false, 0)
	assert_eq(await ai.request_plan("faith-village-6", "play", {}, c), {}, "network down")
	_answer({"error": {"code": "RATE_LIMITED"}}, false, 429)
	assert_eq(await ai.request_plan("faith-village-6", "play", {}, c), {})
	assert_push_warning_count(2)


func test_valid_plan_before_the_boundary_is_applied_once() -> void:
	_answer({"plan": GOOD_PLAN, "source": "llm"})
	var s: LevelState = LevelMachine.init_level(pack, pack.level_by_id("faith-village-6"), FocusAgent.initial_state(), {}, 0)
	var plan: Dictionary = await ai.request_plan("faith-village-6", "play", {}, s.constraints)
	s = LevelMachine.reduce(s, LevelActions.plan_arrived(plan))
	s = LevelMachine.reduce(s, LevelActions.start_play(1000))
	assert_eq(s.plan["itemIds"], ["solat", "zakat", "haji"])
	assert_eq(s.plan["source"], "llm")
	assert_true(s.pending_plan.is_empty(), "the pending plan is used up")
	s = LevelMachine.reduce(s, LevelActions.answer("solat", false, 2000))
	s = LevelMachine.reduce(s, LevelActions.finish_activity())
	s = LevelMachine.reduce(s, LevelActions.start_review_or_progress(3000))
	assert_eq(s.stage, "review")
	assert_eq(s.plan["source"], "deterministic", "the play plan is not applied again to Review")


func test_late_plan_after_the_boundary_does_not_change_the_round() -> void:
	_answer({"plan": GOOD_PLAN, "source": "llm"})
	var s: LevelState = _play_level("faith-village-6")
	var frozen: Dictionary = s.plan.duplicate(true)
	var plan: Dictionary = await ai.request_plan("faith-village-6", "play", {}, s.constraints)
	s = LevelMachine.reduce(s, LevelActions.plan_arrived(plan))
	assert_eq(s.plan, frozen)


func test_plan_with_unknown_items_is_refused() -> void:
	var bad: Dictionary = {"activityType": "match-board", "itemIds": ["nope", "zakat", "haji"], "optionCount": 3, "reasonKey": "all_items"}
	_answer({"plan": bad, "source": "llm"})
	var s: LevelState = LevelMachine.init_level(pack, pack.level_by_id("faith-village-6"), FocusAgent.initial_state(), {}, 0)
	var deterministic: Dictionary = s.plan.duplicate(true)
	var plan: Dictionary = await ai.request_plan("faith-village-6", "play", {}, s.constraints)
	s = LevelMachine.reduce(s, LevelActions.plan_arrived(plan))
	s = LevelMachine.reduce(s, LevelActions.start_play(1000))
	assert_eq(s.plan, deterministic)


func test_a_level_completes_with_the_network_down() -> void:
	server.override = func(_u: String, _b: Variant) -> Variant: return ApiResult.failure("offline")
	ai.prefetch_line("correct.1", "correct")
	var s: LevelState = LevelMachine.init_level(pack, pack.level_by_id("faith-village-6"), FocusAgent.initial_state(), {}, 0)
	for i in s.level["discoverConceptIds"].size():
		s = LevelMachine.reduce(s, LevelActions.next_discover(100 + i))
	for id in s.plan["itemIds"]:
		s = LevelMachine.reduce(s, LevelActions.answer(id, true, 5000))
	s = LevelMachine.reduce(s, LevelActions.finish_activity())
	s = LevelMachine.reduce(s, LevelActions.start_review_or_progress(9000))
	assert_eq(s.stage, "progress")
	assert_eq(ai.cached_line("correct.1"), "", "the catalog line stays")

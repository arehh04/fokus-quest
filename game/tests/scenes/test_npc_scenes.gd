extends GutTest
## AC-27: NPC scenes hold no free-text input. Also checks the building states and the dialogue flow.

const FORBIDDEN: Array = ["LineEdit", "TextEdit", "CodeEdit"]


func _hub(progress: Dictionary) -> HubScene:
	var hub := HubScene.new()
	add_child_autofree(hub)
	hub.setup(App.pack, progress, 0)
	return hub


func test_no_text_input_node_in_the_hub_or_the_dialogue() -> void:
	var hub := _hub(Progress.default_progress())
	assert_gt(hub.npcs.size(), 0, "NPCs loaded")
	hub.dialogue.open(hub.npcs[0].npc)
	hub.open_card(hub.buildings[0].level)
	for cls in FORBIDDEN:
		assert_eq(SceneHelpers.count_class(hub, cls), 0, "no %s in the hub tree" % cls)


func test_no_text_input_in_the_scene_sources() -> void:
	for dir in ["res://scenes/hub/", "res://scenes/levels/", "res://scenes/shell/", "res://scenes/match_board/"]:
		var d := DirAccess.open(dir)
		for f in d.get_files():
			if not (f.ends_with(".gd") or f.ends_with(".tscn")):
				continue
			var text: String = FileAccess.get_file_as_string(dir + f)
			for cls in FORBIDDEN:
				assert_false(text.contains(cls), "%s mentions %s" % [f, cls])


func test_npc_lines_pass_the_validator() -> void:
	var hub := _hub(Progress.default_progress())
	assert_eq(hub.npc_issues, [])


func test_dialogue_moves_on_with_taps_and_closes() -> void:
	var hub := _hub(Progress.default_progress())
	var npc: Dictionary = hub.npcs[0].npc
	hub.dialogue.open(npc)
	assert_true(hub.dialogue.visible)
	for i in npc["lines"].size() - 1:
		hub.dialogue.choose(npc["replies"][0]["key"])
	assert_eq(hub.dialogue.line_index, npc["lines"].size() - 1)
	hub.dialogue.choose("done")
	assert_false(hub.dialogue.visible)


func test_building_states_follow_progress() -> void:
	var p: Dictionary = Progress.default_progress()
	var hub := _hub(p)
	assert_eq(hub.buildings[0].state, "open")
	assert_eq(hub.buildings[1].state, "locked")
	p["completed"] = ["faith-village-1"]
	p["stars"] = {"faith-village-1": 2}
	hub.set_progress(p)
	assert_eq(hub.buildings[0].state, "restored")
	assert_eq(hub.buildings[0].stars, 2)
	assert_eq(hub.buildings[1].state, "open")
	assert_eq(hub.buildings[2].state, "locked")


func test_tap_on_a_building_opens_its_card_and_a_locked_one_cannot_play() -> void:
	var hub := _hub(Progress.default_progress())
	var requested: Array = []
	hub.play_requested.connect(func(l: Dictionary) -> void: requested.append(l["id"]))
	hub.tap_world(hub.buildings[1].global_position)
	assert_true(hub.card.visible)
	hub._on_play()
	assert_eq(requested, [], "level 2 is locked")
	hub.close_card()
	hub.tap_world(hub.buildings[0].global_position)
	hub._on_play()
	assert_eq(requested, ["faith-village-1"])

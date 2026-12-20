extends GutTest
## The main scene wires title, hub, level and back, with no sync started.

func before_each() -> void:
	MotionPrefs.reduced = true


func after_each() -> void:
	MotionPrefs.reduced = false


func _main() -> Control:
	var m: Control = load("res://scenes/shell/main.tscn").instantiate()
	m.autostart_sync = false
	add_child_autofree(m)
	return m


func test_hub_to_level_and_back() -> void:
	var m := _main()
	m.show_hub()
	assert_not_null(m.hub)
	m.hub.tap_world(m.hub.buildings[0].global_position)
	m.hub._on_play()
	assert_not_null(m.level_screen)
	assert_eq(m.controller.level["id"], "faith-village-1")
	assert_null(m.hub, "the hub is left while a level runs")
	m.level_screen.exit_requested.emit()
	assert_not_null(m.hub)
	assert_null(m.controller)


func test_board_level_shows_the_board_after_discover() -> void:
	var m := _main()
	m.start_level(App.pack.level_by_id("faith-village-8"))
	m.controller.next_discover()
	assert_true(m.level_screen.view is BoardPanel)
	var panel: BoardPanel = m.level_screen.view
	assert_gte(panel.board_view.tile, 48.0)
	assert_eq(panel.board_view.cols, 6)


func test_gate_and_report_screens_build() -> void:
	var m := _main()
	m.show_gate()
	m.show_report()
	assert_not_null(m.screen)

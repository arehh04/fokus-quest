extends SceneTree
## Rewrites the golden file. Run: godot --headless --path game -s res://tests/match/support/update_goldens.gd


func _init() -> void:
	var data: Dictionary = GoldenCases.build()
	var f := FileAccess.open(GoldenCases.GOLDEN_PATH, FileAccess.WRITE)
	f.store_string(JSON.stringify(data, "\t", true))
	f.close()
	print("wrote %d goldens" % data.size())
	quit()

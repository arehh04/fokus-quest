extends GutTest
## core must not depend on scenes, Nodes or autoloads (architecture 6.2, AC-16 precondition).

const FORBIDDEN := [
	"res://scenes",
	"extends Node",
	"extends Control",
	"extends CanvasItem",
	"extends SceneTree",
	"get_tree(",
	"PackedScene",
	"Engine.get_singleton",
	"get_node(",
	"$\"",
]


func _scripts(dir: String) -> Array:
	var out: Array = []
	for f in DirAccess.get_files_at(dir):
		if f.ends_with(".gd"):
			out.append(dir.path_join(f))
	for d in DirAccess.get_directories_at(dir):
		out.append_array(_scripts(dir.path_join(d)))
	return out


func _autoload_names() -> Array:
	var names: Array = []
	for p in ProjectSettings.get_property_list():
		var n: String = p["name"]
		if n.begins_with("autoload/"):
			names.append(n.trim_prefix("autoload/"))
	return names


func test_core_has_no_scene_node_or_autoload_dependency() -> void:
	var files := _scripts("res://core")
	assert_gt(files.size(), 15, "core scripts were found")
	var autoloads := _autoload_names()
	var app_word := RegEx.new()
	app_word.compile("\\bApp\\b")
	for path in files:
		var text := FileAccess.get_file_as_string(path)
		for needle in FORBIDDEN:
			assert_false(text.contains(needle), "%s contains %s" % [path, needle])
		assert_null(app_word.search(text), "%s mentions App" % path)
		for a in autoloads:
			var re := RegEx.new()
			re.compile("\\b%s\\b" % a)
			assert_null(re.search(text), "%s uses autoload %s" % [path, a])


func test_core_classes_are_not_nodes() -> void:
	for path in _scripts("res://core"):
		var script: GDScript = load(path)
		assert_not_null(script, path)
		assert_false(ClassDB.is_parent_class(String(script.get_instance_base_type()), "Node"), path + " extends a Node type")

extends GutTest
## The App autoload creates the services in the documented order and rejects nothing in the bundled pack.


func test_services_are_created_in_order() -> void:
	var app: Node = get_node("/root/App")
	var names: Array = []
	for c in app.get_children():
		names.append(String(c.name))
	assert_eq(names, ["Settings", "SaveStore", "EventLog", "ApiClient", "SyncClient", "AiClient", "Audio", "Tts", "WebBridge"])
	assert_eq(app.boot_issues, [])
	assert_not_null(app.pack)

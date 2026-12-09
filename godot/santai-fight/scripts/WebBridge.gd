extends Node
class_name WebBridge

signal match_init_received(config: Dictionary)
signal player_input_received(slot: int, input_data: Dictionary)
signal pause_changed(paused: bool)

var _js_callback: Variant = null

func _ready() -> void:
	if OS.has_feature("web"):
		_js_callback = JavaScriptBridge.create_callback(_on_window_message)
		var win := JavaScriptBridge.get_interface("window")
		if win != null:
			win.addEventListener("message", _js_callback)
		send_to_host({"type": "ready"})

func _on_window_message(args: Array) -> void:
	if args.is_empty():
		return
	var event_obj: Variant = args[0]
	if event_obj == null:
		return
	var raw_data: Variant = event_obj.data
	if raw_data == null:
		return
	var json_str := ""
	if typeof(raw_data) == TYPE_STRING:
		json_str = raw_data
	else:
		var js_json := JavaScriptBridge.get_interface("JSON")
		if js_json != null:
			json_str = str(js_json.stringify(raw_data))
	if json_str.is_empty():
		return
	var parsed: Variant = JSON.parse_string(json_str)
	if typeof(parsed) != TYPE_DICTIONARY:
		return
	var msg: Dictionary = parsed
	var msg_type := str(msg.get("type", ""))
	if msg_type == "init":
		match_init_received.emit(msg)
	elif msg_type == "input":
		var slot := int(msg.get("slot", 0))
		if slot == 1 or slot == 2:
			player_input_received.emit(slot, msg)
	elif msg_type == "pause":
		pause_changed.emit(bool(msg.get("paused", false)))

func send_to_host(payload: Dictionary) -> void:
	if not OS.has_feature("web"):
		return
	var json_text := JSON.stringify(payload)
	var js_code := "if(window.parent && window.parent !== window){window.parent.postMessage(" + json_text + ", '*');}"
	JavaScriptBridge.eval(js_code)

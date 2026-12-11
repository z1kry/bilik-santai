class_name WebBridge
extends Node

signal host_message(msg: Dictionary)

var _js_callback = null

func _ready() -> void:
	if OS.has_feature("web"):
		_js_callback = JavaScriptBridge.create_callback(_on_js_receive)
		var win = JavaScriptBridge.get_interface("window")
		if win != null:
			win.__kembaraReceive = _js_callback
			send_to_host("ready", {"ok": true})

func _on_js_receive(args: Array) -> void:
	if args.size() == 0:
		return
	var raw = str(args[0])
	var parsed = JSON.parse_string(raw)
	if typeof(parsed) == TYPE_DICTIONARY:
		host_message.emit(parsed)

func send_to_host(msg_type: String, payload: Dictionary) -> void:
	if not OS.has_feature("web"):
		return
	var envelope = {
		"source": "masa-kembara-godot",
		"type": msg_type,
		"payload": payload
	}
	var json_str = JSON.stringify(envelope)
	var js = "if(window.parent){window.parent.postMessage(" + json_str + ", '*');}"
	JavaScriptBridge.eval(js)

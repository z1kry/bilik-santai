extends Node2D

const ACT_SCENES := {
	1: "res://scenes/Act1_KebunGetah.tscn",
	2: "res://scenes/Act2_PayaBakau.tscn",
	3: "res://scenes/Act3_LombongKilang.tscn",
	4: "res://scenes/Act4_PekanHujan.tscn",
	5: "res://scenes/Act5_SempadanSenja.tscn",
	6: "res://scenes/Ending_Subuh.tscn",
}

const ACT_INFO := {
	1: {"title": "Act I · Kebun Getah", "sub": "Rubber Estate — Beware the Jerat & Hantu Galah"},
	2: {"title": "Act II · Paya Bakau", "sub": "Mangrove Swamp — Pole the Sampan & Lure the Floaters"},
	3: {"title": "Act III · Lombong Kilang", "sub": "Abandoned Kapal Korek — Chains, Gears & Levers"},
	4: {"title": "Act IV · Pekan Hujan", "sub": "Flooded Shophouses & KTM Railway Bridge"},
	5: {"title": "Act V · Sempadan Senja", "sub": "Wayang Kulit Shadow Realm — Sever the Dalang's Threads"},
	6: {"title": "SUBUH", "sub": "Dawn breaks over the kampung..."},
}

var bridge: SenjaWebBridge
var post_process: PostProcessOverlay
var lightning: LightningController
var act_holder: Node2D
var current_act_node: Node = null
var current_act_num: int = 1

# Party Pass-the-Torch State
var players: Array[Dictionary] = []
var active_idx: int = 0
var deaths_total: int = 0
var acts_cleared: int = 0
var completed: bool = false
var _transitioning: bool = false
var _sync_acc: float = 0.0

# Subtle Limbo Monochrome Overlay (Act Title Whisper & Torch-Pass Banner)
var ui_layer: CanvasLayer
var title_lbl: Label
var sub_lbl: Label
var whisper_lbl: Label
var title_timer: float = 0.0
var whisper_timer: float = 0.0

func _ready() -> void:
	bridge = SenjaWebBridge.new()
	add_child(bridge)
	bridge.host_message.connect(_on_host_message)

	act_holder = Node2D.new()
	add_child(act_holder)

	post_process = load("res://scenes/PostProcess.tscn").instantiate()
	add_child(post_process)

	lightning = LightningController.new()
	add_child(lightning)
	lightning.flash_changed.connect(func(v: float): post_process.set_flash(v))

	_build_minimal_overlay()
	_load_act(1)

	if not OS.has_feature("web"):
		_init_room([{"id": "local_1", "name": "Traveler", "isBot": false}])

func _build_minimal_overlay() -> void:
	ui_layer = CanvasLayer.new()
	ui_layer.layer = 50
	add_child(ui_layer)

	title_lbl = Label.new()
	title_lbl.position = Vector2(140, 88)
	title_lbl.size = Vector2(1000, 48)
	title_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title_lbl.add_theme_font_size_override("font_size", 32)
	title_lbl.add_theme_color_override("font_color", Color(0.86, 0.86, 0.86, 0.92))
	title_lbl.add_theme_color_override("font_outline_color", Color(0.02, 0.02, 0.02, 0.9))
	title_lbl.add_theme_constant_override("outline_size", 5)
	ui_layer.add_child(title_lbl)

	sub_lbl = Label.new()
	sub_lbl.position = Vector2(140, 138)
	sub_lbl.size = Vector2(1000, 28)
	sub_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub_lbl.add_theme_font_size_override("font_size", 15)
	sub_lbl.add_theme_color_override("font_color", Color(0.72, 0.72, 0.72, 0.85))
	sub_lbl.add_theme_color_override("font_outline_color", Color(0.02, 0.02, 0.02, 0.85))
	sub_lbl.add_theme_constant_override("outline_size", 4)
	ui_layer.add_child(sub_lbl)

	whisper_lbl = Label.new()
	whisper_lbl.position = Vector2(140, 650)
	whisper_lbl.size = Vector2(1000, 32)
	whisper_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	whisper_lbl.add_theme_font_size_override("font_size", 17)
	whisper_lbl.add_theme_color_override("font_color", Color(0.85, 0.85, 0.85, 0.92))
	whisper_lbl.add_theme_color_override("font_outline_color", Color(0.02, 0.02, 0.02, 0.92))
	whisper_lbl.add_theme_constant_override("outline_size", 4)
	ui_layer.add_child(whisper_lbl)

func _show_act_card(num: int) -> void:
	var info: Dictionary = ACT_INFO.get(num, ACT_INFO[1])
	title_lbl.text = str(info["title"])
	sub_lbl.text = str(info["sub"])
	title_timer = 4.2

func _show_whisper(msg: String, dur: float = 2.8) -> void:
	whisper_lbl.text = msg
	whisper_timer = dur

func _on_host_message(msg: Dictionary) -> void:
	var t := str(msg.get("type", ""))
	if t == "init":
		_init_room(msg.get("players", []))
	elif t == "input":
		var pid := str(msg.get("playerId", ""))
		var inp: Dictionary = msg.get("input", {})
		if _is_active_holder(pid):
			var pl := _get_active_player()
			if pl != null:
				pl.apply_phone_input(inp)
	elif t == "jump-act":
		var target_act := clampi(int(msg.get("act", 1)), 1, 6)
		_load_act(target_act)
	elif t == "host-finish":
		_finish_session("SENJA Journey Tallied — Reached %s" % str(ACT_INFO.get(current_act_num, ACT_INFO[1])["title"]))

func _init_room(raw_players: Array) -> void:
	players.clear()
	for p in raw_players:
		if not bool(p.get("isBot", false)):
			players.append({
				"id": str(p.get("id", "")),
				"name": str(p.get("name", "Player")),
				"score": 0,
			})
	if players.size() == 0:
		for p in raw_players:
			players.append({
				"id": str(p.get("id", "p0")),
				"name": str(p.get("name", "Traveler")),
				"score": 0,
			})
	active_idx = 0
	deaths_total = 0
	acts_cleared = 0
	completed = false
	_sync_phones()

func _is_active_holder(pid: String) -> bool:
	if players.size() == 0:
		return true
	return str(players[active_idx]["id"]) == pid

func _get_active_player() -> PlayerChild:
	if current_act_node != null and current_act_node.has_method("get_player"):
		return current_act_node.call("get_player") as PlayerChild
	return null

func _load_act(num: int) -> void:
	if _transitioning:
		return
	_transitioning = true
	current_act_num = num
	AudioEngine.set_threat_proximity(0.0)
	AudioEngine.set_underwater(false)
	post_process.set_subuh_lift(0.0)
	post_process.set_fade_black(0.0)

	if current_act_node != null:
		current_act_node.queue_free()
		current_act_node = null

	var path: String = ACT_SCENES.get(num, ACT_SCENES[1])
	var packed := load(path) as PackedScene
	if packed != null:
		current_act_node = packed.instantiate()
		act_holder.add_child(current_act_node)
		if current_act_node.has_signal("act_completed"):
			current_act_node.connect("act_completed", _on_act_completed)
		if current_act_node.has_signal("player_died"):
			current_act_node.connect("player_died", _on_player_died)
		if current_act_node.has_signal("subuh_progress"):
			current_act_node.connect("subuh_progress", func(v: float): post_process.set_subuh_lift(v))
		if current_act_node.has_signal("ending_finished"):
			current_act_node.connect("ending_finished", _on_ending_finished)

	# Configure per-Act Lightning & Ambience profile
	if num == 1:
		AudioEngine.set_ambience_profile("kebun")
		lightning.configure(false)
	elif num == 2:
		AudioEngine.set_ambience_profile("swamp")
		lightning.configure(false)
	elif num == 3:
		AudioEngine.set_ambience_profile("dredge")
		lightning.configure(false)
	elif num == 4:
		AudioEngine.set_ambience_profile("storm")
		lightning.configure(true, 4.2, 8.8)
	elif num == 5:
		AudioEngine.set_ambience_profile("shadow")
		lightning.configure(true, 8.0, 15.0)
	else:
		AudioEngine.set_ambience_profile("subuh")
		lightning.configure(false)

	_show_act_card(num)
	_transitioning = false
	_sync_phones()

func _on_act_completed(next_act: int) -> void:
	acts_cleared = maxi(acts_cleared, current_act_num)
	if players.size() > 0:
		players[active_idx]["score"] = int(players[active_idx]["score"]) + 200
	_load_act(next_act)

func _on_player_died(reason: String) -> void:
	deaths_total += 1
	if players.size() > 1:
		active_idx = (active_idx + 1) % players.size()
		AudioEngine.play_sfx("torch_pass")
		_show_whisper("%s — Torch Passed to %s" % [reason, str(players[active_idx]["name"])], 3.2)
	else:
		_show_whisper(reason, 2.2)
	_sync_phones(35)

func _on_ending_finished() -> void:
	completed = true
	for i in range(players.size()):
		players[i]["score"] = int(players[i]["score"]) + 350
	_sync_phones()
	_finish_session("SUBUH — Reunited Beyond Waktu Senja!")

func _finish_session(headline: String) -> void:
	var scores: Dictionary = {}
	for p in players:
		var pts := maxi(100, int(p["score"]) + acts_cleared * 90)
		scores[str(p["id"])] = {
			"points": pts,
			"badge": "🏮 Subuh Survivor" if completed else "🏮 Act %d Walker" % current_act_num
		}
	bridge.send_to_host("finish", {"headline": headline, "scores": scores})

func _process(delta: float) -> void:
	if title_timer > 0.0:
		title_timer -= delta
		var a := clampf(title_timer / 1.2, 0.0, 1.0)
		title_lbl.modulate.a = a
		sub_lbl.modulate.a = a
	else:
		title_lbl.modulate.a = 0.0
		sub_lbl.modulate.a = 0.0

	if whisper_timer > 0.0:
		whisper_timer -= delta
		whisper_lbl.modulate.a = clampf(whisper_timer / 0.8, 0.0, 1.0)
	else:
		whisper_lbl.modulate.a = 0.0

	_sync_acc += delta
	if _sync_acc >= 0.14:
		_sync_acc = 0.0
		_sync_phones()

func _sync_phones(vibrate_ms: int = 0) -> void:
	if players.size() == 0:
		return
	var pl := _get_active_player()
	var info: Dictionary = ACT_INFO.get(current_act_num, ACT_INFO[1])
	var holder_name := str(players[active_idx]["name"])
	var next_name := str(players[(active_idx + 1) % players.size()]["name"])
	var states: Dictionary = {}
	for i in range(players.size()):
		var pid := str(players[i]["id"])
		var is_holder := (i == active_idx)
		var st := {
			"gameId": "senja",
			"isActiveHolder": is_holder,
			"holderName": holder_name,
			"nextHolderName": next_name,
			"actNumber": current_act_num,
			"actTitle": str(info["title"]),
			"actSubtitle": str(info["sub"]),
			"deaths": deaths_total,
			"pelitaCarried": pl.pelita_carried if pl != null else true,
			"isHiding": pl.is_hiding if pl != null else false,
			"inWater": pl.in_water if pl != null else false,
			"breathRatio": clampf(pl.breath_left / PlayerChild.MAX_BREATH, 0.0, 1.0) if pl != null else 1.0,
			"interactHint": pl.interact_hint if pl != null else "",
			"threatLevel": AudioEngine.threat_current,
			"completed": completed,
		}
		if vibrate_ms > 0 and is_holder:
			st["vibrate"] = vibrate_ms
		states[pid] = st
	bridge.send_to_host("state", {"states": states})

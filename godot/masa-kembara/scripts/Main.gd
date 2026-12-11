extends Node2D

const ARENA_BOUNDS := Rect2(84.0, 195.0, 1112.0, 455.0)
const HUB_GUILD_POS := Vector2(280.0, 310.0)
const HUB_PORTAL_POS := Vector2(640.0, 225.0)
const HUB_MERCHANT_POS := Vector2(960.0, 290.0)
const HUB_BLACKSMITH_POS := Vector2(980.0, 520.0)
const HUB_SULTAN_POS := Vector2(640.0, 355.0)

var bridge: WebBridge
var backdrop: Sprite2D
var ysort_world: Node2D
var fx_layer: Node2D
var npc_nodes: Array[Node2D] = []
var beacon_nodes: Array[Node2D] = []

var heroes: Array[HeroUnit] = []
var enemies: Array[EnemyUnit] = []
var projectiles: Array[Dictionary] = []
var danger_zones: Array[Dictionary] = []
var spectator_ids: Array[String] = []

var chapter: int = 1
var sub_stage: int = 0
var location_key: String = "kampung_hub"
var location_name: String = "Kampung Town Hub"
var objective_text: String = "Select your Malaysian Heroes on your phone!"
var ui_mode: String = "hero-select"

var active_dialogue_speaker: String = "Sultan Mahmud Shah"
var active_dialogue_portrait: String = "sultan_mahmud"
var active_dialogue_text: String = "Welcome to Masa Kembara, brave adventurers! Choose your hero on your phone to begin."
var dialogue_queue: Array[Dictionary] = []

var party_level: int = 1
var party_exp: int = 0
var party_gold: int = 250

var ch2_visited: Dictionary = {"guild": false, "merchant": false, "blacksmith": false}
var dungeon_clears: Dictionary = {"buragas": 0, "pontianak": 0, "bunian": 0}
var current_dungeon_wing: String = ""
var current_dungeon_diff: String = "easy"
var quiz_index: int = 0
var infinite_floor: int = 0
var enemy_seq: int = 1
var sync_acc: float = 0.0
var game_finished: bool = false
var selected_heroes_map: Dictionary = {}

# HUD Nodes
var hud_layer: CanvasLayer
var top_plaque_lbl: Label
var objective_lbl: Label
var boss_bar_panel: PanelContainer
var boss_name_lbl: Label
var boss_bar_fill: ColorRect
var dialogue_panel: PanelContainer
var dialogue_portrait: TextureRect
var dialogue_speaker_lbl: Label
var dialogue_body_lbl: Label
var party_hud_box: VBoxContainer
var toast_lbl: Label
var toast_timer: float = 0.0

func _ready() -> void:
	bridge = WebBridge.new()
	add_child(bridge)
	bridge.host_message.connect(_on_host_message)

	backdrop = Sprite2D.new()
	backdrop.centered = false
	backdrop.scale = Vector2(1280.0 / 960.0, 720.0 / 540.0)
	backdrop.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	add_child(backdrop)

	fx_layer = Node2D.new()
	add_child(fx_layer)

	ysort_world = Node2D.new()
	ysort_world.y_sort_enabled = true
	add_child(ysort_world)

	_build_stardew_hud()
	_set_location("kampung_hub", "Kampung Town Hub")
	_spawn_hub_npcs()

	# Local fallback preview if run outside BilikSantai browser
	if not OS.has_feature("web"):
		_init_room([{"id": "local_1", "name": "Zikry", "isBot": false}])

func _build_stardew_hud() -> void:
	hud_layer = CanvasLayer.new()
	add_child(hud_layer)

	# Warm Stardew Wooden StyleBox helper
	var wood_style := _make_wood_panel(Color(0.95, 0.85, 0.65, 0.96), Color(0.45, 0.26, 0.12))

	# Top-Left Chapter & Objective Plaque
	var obj_panel := PanelContainer.new()
	obj_panel.add_theme_stylebox_override("panel", wood_style)
	obj_panel.position = Vector2(16, 14)
	obj_panel.custom_minimum_size = Vector2(460, 56)
	hud_layer.add_child(obj_panel)

	objective_lbl = Label.new()
	objective_lbl.add_theme_font_size_override("font_size", 15)
	objective_lbl.add_theme_color_override("font_color", Color(0.22, 0.12, 0.05))
	objective_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD
	obj_panel.add_child(objective_lbl)

	# Top-Right Masa Kembara LV / EXP / Gold Plaque (matches reference art!)
	var right_panel := PanelContainer.new()
	right_panel.add_theme_stylebox_override("panel", wood_style)
	right_panel.position = Vector2(1010, 14)
	right_panel.custom_minimum_size = Vector2(254, 72)
	hud_layer.add_child(right_panel)

	top_plaque_lbl = Label.new()
	top_plaque_lbl.add_theme_font_size_override("font_size", 14)
	top_plaque_lbl.add_theme_color_override("font_color", Color(0.22, 0.12, 0.05))
	right_panel.add_child(top_plaque_lbl)

	# Left Party HP/Lives Compact Strip
	party_hud_box = VBoxContainer.new()
	party_hud_box.position = Vector2(16, 82)
	party_hud_box.custom_minimum_size = Vector2(230, 120)
	hud_layer.add_child(party_hud_box)

	# Top-Center Boss Health Bar
	boss_bar_panel = PanelContainer.new()
	boss_bar_panel.add_theme_stylebox_override("panel", _make_wood_panel(Color(0.14, 0.08, 0.1, 0.94), Color(0.88, 0.25, 0.25)))
	boss_bar_panel.position = Vector2(390, 82)
	boss_bar_panel.custom_minimum_size = Vector2(500, 48)
	boss_bar_panel.visible = false
	hud_layer.add_child(boss_bar_panel)

	var bvbox := VBoxContainer.new()
	boss_bar_panel.add_child(bvbox)
	boss_name_lbl = Label.new()
	boss_name_lbl.add_theme_font_size_override("font_size", 14)
	boss_name_lbl.add_theme_color_override("font_color", Color(1.0, 0.85, 0.35))
	boss_name_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	bvbox.add_child(boss_name_lbl)

	var bar_wrap := ColorRect.new()
	bar_wrap.color = Color(0.12, 0.12, 0.18)
	bar_wrap.custom_minimum_size = Vector2(468, 14)
	bvbox.add_child(bar_wrap)

	boss_bar_fill = ColorRect.new()
	boss_bar_fill.color = Color(0.92, 0.22, 0.22)
	boss_bar_fill.size = Vector2(468, 14)
	bar_wrap.add_child(boss_bar_fill)

	# Floating Event Toast
	toast_lbl = Label.new()
	toast_lbl.position = Vector2(240, 138)
	toast_lbl.size = Vector2(800, 32)
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_lbl.add_theme_font_size_override("font_size", 20)
	toast_lbl.add_theme_color_override("font_color", Color(1.0, 0.92, 0.42))
	toast_lbl.add_theme_color_override("font_outline_color", Color(0.08, 0.05, 0.05))
	toast_lbl.add_theme_constant_override("outline_size", 5)
	hud_layer.add_child(toast_lbl)

	# Bottom Stardew Valley Wooden Dialogue Box with 64x64 Portrait!
	dialogue_panel = PanelContainer.new()
	dialogue_panel.add_theme_stylebox_override("panel", wood_style)
	dialogue_panel.position = Vector2(210, 566)
	dialogue_panel.custom_minimum_size = Vector2(860, 136)
	hud_layer.add_child(dialogue_panel)

	var dhbox := HBoxContainer.new()
	dhbox.add_theme_constant_override("separation", 16)
	dialogue_panel.add_child(dhbox)

	dialogue_portrait = TextureRect.new()
	dialogue_portrait.custom_minimum_size = Vector2(96, 96)
	dialogue_portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	dialogue_portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	dialogue_portrait.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	dhbox.add_child(dialogue_portrait)

	var dtext_box := VBoxContainer.new()
	dtext_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dhbox.add_child(dtext_box)

	dialogue_speaker_lbl = Label.new()
	dialogue_speaker_lbl.add_theme_font_size_override("font_size", 18)
	dialogue_speaker_lbl.add_theme_color_override("font_color", Color(0.48, 0.18, 0.05))
	dtext_box.add_child(dialogue_speaker_lbl)

	dialogue_body_lbl = Label.new()
	dialogue_body_lbl.add_theme_font_size_override("font_size", 16)
	dialogue_body_lbl.add_theme_color_override("font_color", Color(0.18, 0.1, 0.04))
	dialogue_body_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD
	dtext_box.add_child(dialogue_body_lbl)

func _make_wood_panel(bg: Color, border: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(4)
	sb.set_corner_radius_all(10)
	sb.content_margin_left = 14
	sb.content_margin_right = 14
	sb.content_margin_top = 8
	sb.content_margin_bottom = 8
	return sb

func _set_location(key: String, title: String) -> void:
	location_key = key
	location_name = title
	var path := "res://assets/maps/%s.jpg" % key
	if ResourceLoader.exists(path):
		backdrop.texture = load(path)
	_clear_combat_entities()
	for n in npc_nodes:
		n.queue_free()
	npc_nodes.clear()
	for b in beacon_nodes:
		b.queue_free()
	beacon_nodes.clear()

func _clear_combat_entities() -> void:
	for e in enemies:
		if is_instance_valid(e):
			e.queue_free()
	enemies.clear()
	for p in projectiles:
		if is_instance_valid(p["node"]):
			p["node"].queue_free()
	projectiles.clear()
	for dz in danger_zones:
		if is_instance_valid(dz["node"]):
			dz["node"].queue_free()
	danger_zones.clear()

func _spawn_npc(sprite_name: String, label_text: String, pos: Vector2) -> void:
	var root := Node2D.new()
	root.position = pos
	var spr := Sprite2D.new()
	spr.hframes = 4
	spr.vframes = 4
	spr.frame = 0
	spr.scale = Vector2(2.35, 2.35)
	spr.position = Vector2(0, -24)
	spr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var p := "res://assets/sprites/%s.png" % sprite_name
	if ResourceLoader.exists(p):
		spr.texture = load(p)
	root.add_child(spr)

	var lbl := Label.new()
	lbl.text = label_text
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.position = Vector2(-90, -76)
	lbl.size = Vector2(180, 18)
	lbl.add_theme_font_size_override("font_size", 11)
	lbl.add_theme_color_override("font_color", Color(1.0, 0.94, 0.65))
	lbl.add_theme_color_override("font_outline_color", Color(0.08, 0.05, 0.03))
	lbl.add_theme_constant_override("outline_size", 3)
	root.add_child(lbl)

	ysort_world.add_child(root)
	npc_nodes.append(root)

func _spawn_beacon(pos: Vector2, col: Color, tag: String) -> void:
	var n := Node2D.new()
	n.position = pos
	var ring := Line2D.new()
	ring.width = 4.0
	ring.default_color = col
	var pts := PackedVector2Array()
	for i in range(25):
		var a := float(i) / 24.0 * TAU
		pts.append(Vector2(cos(a) * 34.0, sin(a) * 20.0))
	ring.points = pts
	n.add_child(ring)

	var lbl := Label.new()
	lbl.text = tag
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.position = Vector2(-70, 22)
	lbl.size = Vector2(140, 18)
	lbl.add_theme_font_size_override("font_size", 11)
	lbl.add_theme_color_override("font_color", col)
	lbl.add_theme_color_override("font_outline_color", Color(0.05, 0.05, 0.08))
	lbl.add_theme_constant_override("outline_size", 3)
	n.add_child(lbl)

	fx_layer.add_child(n)
	beacon_nodes.append(n)

func _spawn_hub_npcs() -> void:
	_spawn_npc("sultan_mahmud", "Sultan Mahmud Shah", HUB_SULTAN_POS)
	_spawn_npc("che_siti", "Guild: Che Siti Wan Kembang", HUB_GUILD_POS)
	_spawn_npc("puteri_saadong", "Merchant: Puteri Saadong", HUB_MERCHANT_POS)
	_spawn_npc("awang_sulung", "Blacksmith: Awang Sulung", HUB_BLACKSMITH_POS)
	if chapter == 10:
		_spawn_npc("pak_pandir", "Pak Pandir (Dungeon Gate)", HUB_PORTAL_POS + Vector2(0, 34))
	_refresh_hub_beacons()

func _refresh_hub_beacons() -> void:
	for b in beacon_nodes:
		b.queue_free()
	beacon_nodes.clear()
	if location_key != "kampung_hub":
		return
	if chapter == 2:
		if not ch2_visited["guild"]:
			_spawn_beacon(HUB_GUILD_POS + Vector2(0, 26), Color(1.0, 0.85, 0.2), "★ GUILD HALL")
		if not ch2_visited["merchant"]:
			_spawn_beacon(HUB_MERCHANT_POS + Vector2(0, 26), Color(0.22, 0.9, 0.55), "★ MERCHANT")
		if not ch2_visited["blacksmith"]:
			_spawn_beacon(HUB_BLACKSMITH_POS + Vector2(0, 26), Color(1.0, 0.52, 0.18), "★ BLACKSMITH")
	elif chapter == 3:
		_spawn_beacon(HUB_PORTAL_POS + Vector2(0, 20), Color(0.76, 0.45, 1.0), "★ TRAINING DUNGEON")
		_spawn_beacon(HUB_BLACKSMITH_POS + Vector2(0, 26), Color(1.0, 0.52, 0.18), "FORGE")
		if _total_dungeon_clears() >= 1:
			_spawn_beacon(HUB_GUILD_POS + Vector2(0, 26), Color(1.0, 0.85, 0.2), "★ CH 4 QUEST!")
	elif chapter == 4:
		_spawn_beacon(HUB_GUILD_POS + Vector2(0, 26), Color(1.0, 0.85, 0.2), "★ SI TANGGANG QUEST")
	elif chapter == 5:
		_spawn_beacon(HUB_MERCHANT_POS + Vector2(0, 26), Color(0.22, 0.9, 0.55), "★ NENEK KEBAYAN QUEST")
	elif chapter == 6:
		_spawn_beacon(HUB_SULTAN_POS + Vector2(0, 26), Color(1.0, 0.4, 0.35), "★ RAJA BERSIONG QUEST")
	elif chapter == 7:
		_spawn_beacon(HUB_GUILD_POS + Vector2(0, 26), Color(0.2, 0.85, 1.0), "★ FIND PAK PANDIR")
	elif chapter == 10:
		_spawn_beacon(HUB_PORTAL_POS + Vector2(0, 28), Color(0.85, 0.35, 1.0), "★ INFINITE DUNGEON!")

func _show_toast(msg: String) -> void:
	toast_lbl.text = msg
	toast_timer = 3.2

func _show_dialogue(speaker: String, portrait: String, text: String) -> void:
	active_dialogue_speaker = speaker
	active_dialogue_portrait = portrait
	active_dialogue_text = text
	dialogue_speaker_lbl.text = speaker + ":"
	dialogue_body_lbl.text = "\"" + text + "\""
	var p := "res://assets/portraits/%s.png" % portrait
	if ResourceLoader.exists(p):
		dialogue_portrait.texture = load(p)
	dialogue_panel.visible = true

func _hide_dialogue() -> void:
	dialogue_panel.visible = false

# ─── Room Initialization & Input Handling ───────────────────────────────
func _on_host_message(msg: Dictionary) -> void:
	var mtype := str(msg.get("type", ""))
	if mtype == "init":
		_init_room(msg.get("players", []))
	elif mtype == "input":
		_handle_player_input(str(msg.get("playerId", "")), msg.get("input", {}))
	elif mtype == "host-finish":
		_finish_game("Host ended Masa Kembara — Heroic Journey Tallied!")

func _init_room(players_raw: Array) -> void:
	for h in heroes:
		h.queue_free()
	heroes.clear()
	spectator_ids.clear()
	selected_heroes_map.clear()

	var slots := ["p1", "p2", "p3"]
	var defaults := ["hang_tuah", "ledang", "mahsuri"]

	for i in range(players_raw.size()):
		var p: Dictionary = players_raw[i]
		var pid := str(p.get("id", "p_%d" % i))
		var pname := str(p.get("name", "Hero %d" % (i + 1)))
		var is_bot := bool(p.get("isBot", false))
		if i < 3:
			var hu := HeroUnit.new()
			hu.setup(pid, pname, slots[i], defaults[i], is_bot)
			hu.position = Vector2(540.0 + i * 100.0, 455.0)
			ysort_world.add_child(hu)
			heroes.append(hu)
			if is_bot:
				selected_heroes_map[pid] = defaults[i]
		else:
			spectator_ids.append(pid)

	chapter = 1
	sub_stage = 0
	ui_mode = "hero-select"
	objective_text = "Chapter 1: Select your Hero on your phone (P1 Swordsman compulsory)!"
	_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Welcome to Masa Kembara! Choose your Malaysian hero on your phone to begin combat training.")
	_check_hero_selection_complete()
	_sync_phones()

func _handle_player_input(player_id: String, inp: Dictionary) -> void:
	if game_finished:
		return
	var hero := _find_hero(player_id)
	if hero == null:
		return
	var act := str(inp.get("action", ""))

	if act == "move":
		hero.input_vec = Vector2(float(inp.get("moveX", 0.0)), float(inp.get("moveY", 0.0)))
		return

	if act == "select-hero" and ui_mode == "hero-select":
		var hid := str(inp.get("heroId", "hang_tuah"))
		if GameData.HEROES.has(hid):
			hero.apply_hero(hid)
			selected_heroes_map[player_id] = hid
			_show_toast("%s chose %s!" % [hero.player_name, hero.hero_name])
			_check_hero_selection_complete()
			_sync_phones()
		return

	if act == "advance-dialogue" and ui_mode == "dialogue":
		ui_mode = "explore"
		_hide_dialogue()
		_sync_phones()
		return

	if act == "close-menu":
		if ui_mode in ["guild", "merchant", "blacksmith", "dungeon-select"]:
			ui_mode = "explore"
			_hide_dialogue()
			_check_ch2_completion()
			_sync_phones()
		return

	if act == "hire-companion" and ui_mode == "guild":
		var pick := str(inp.get("heroId", "hang_jebat"))
		_complete_companion_hire(pick)
		return

	if act == "buy-item" and ui_mode == "merchant":
		var iid := str(inp.get("itemId", ""))
		if GameData.ITEMS.has(iid):
			var cost := int(GameData.ITEMS[iid]["cost"])
			if party_gold >= cost:
				party_gold -= cost
				if iid == "dragon_heart":
					hero.lives += 1
					_show_toast("%s gained +1 Extra Life from Dragon Heart!" % hero.player_name)
				else:
					hero.items[iid] = int(hero.items.get(iid, 0)) + 1
					_show_toast("%s bought %s!" % [hero.player_name, GameData.ITEMS[iid]["name"]])
				_sync_phones()
		return

	if act == "upgrade-weapon" and ui_mode == "blacksmith":
		if hero.weapon_level < 5:
			var gem_cost := hero.weapon_level
			var gold_cost := hero.weapon_level * 90
			if hero.gems >= gem_cost and party_gold >= gold_cost:
				hero.gems -= gem_cost
				party_gold -= gold_cost
				hero.weapon_level += 1
				hero.score += 120
				_show_toast("Awang Sulung forged %s Lv.%d!" % [hero.weapon_name, hero.weapon_level])
				_sync_phones()
		return

	if act == "enter-dungeon" and ui_mode == "dungeon-select":
		var wing := str(inp.get("wing", "buragas"))
		var diff := str(inp.get("difficulty", "easy"))
		if int(dungeon_clears.get(wing, 0)) < 2:
			_start_ch3_dungeon(wing, diff)
		return

	if act == "accept-quest":
		_start_chapter_quest()
		return

	if act == "quiz-answer" and ui_mode == "quiz":
		_handle_quiz_answer(int(inp.get("choiceIndex", -1)))
		return

	if act == "use-item":
		_use_consumable(hero, str(inp.get("itemId", "")))
		return

	if ui_mode != "explore":
		return

	if act == "interact":
		_try_interact(hero)
	elif act == "attack":
		_perform_hero_attack(hero)
	elif act == "skill2":
		_perform_hero_skill(hero, 2)
	elif act == "skill3":
		_perform_hero_skill(hero, 3)
	elif act == "dodge":
		_perform_hero_dodge(hero)

func _check_hero_selection_complete() -> void:
	for h in heroes:
		if not h.is_npc and not selected_heroes_map.has(h.player_id):
			return
	# All human players picked! Start Chapter 1 simple combat training
	ui_mode = "explore"
	sub_stage = 1
	objective_text = "Chapter 1 Training: Defeat the 3 training Buragas in Kampung Hub!"
	_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Splendid choices! Test your blades and spells on these 3 training Buragas to prove your readiness.")
	for i in range(3):
		_spawn_enemy("buragas", "Training Buragas", Vector2(440.0 + i * 200.0, 310.0), 55.0, 7.0, 92.0, false)

func _complete_companion_hire(pick_id: String) -> void:
	# Fill party up to 3 heroes per Excel rule!
	if heroes.size() == 1:
		var m := HeroUnit.new()
		m.setup("npc_mayang", "Mayang Selida", "npc", "mayang_selida", true)
		m.position = Vector2(560.0, 440.0)
		ysort_world.add_child(m)
		heroes.append(m)
	if heroes.size() < 3:
		var chosen := "hang_jebat" if pick_id == "hang_jebat" else "hang_nadim"
		var c := HeroUnit.new()
		c.setup("npc_" + chosen, GameData.HEROES[chosen]["name"], "npc", chosen, true)
		c.position = Vector2(680.0, 440.0)
		ysort_world.add_child(c)
		heroes.append(c)
	ch2_visited["guild"] = true
	ui_mode = "explore"
	_hide_dialogue()
	_show_toast("Party of 3 assembled at the Guild Hall!")
	_check_ch2_completion()
	_sync_phones()

func _check_ch2_completion() -> void:
	if chapter != 2:
		return
	_refresh_hub_beacons()
	if ch2_visited["guild"] and ch2_visited["merchant"] and ch2_visited["blacksmith"] and heroes.size() >= 3:
		chapter = 3
		objective_text = "Chapter 3: Walk to the Purple Portal to enter Batu Belah Training Dungeon!"
		_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "All town checkpoints complete! Enter the Purple Portal to train in Batu Belah Batu Bertangkup Dungeon and unlock Skills 2 & 3!")
		_refresh_hub_beacons()

func _try_interact(hero: HeroUnit) -> void:
	if location_key != "kampung_hub":
		return
	var pos := hero.position
	if pos.distance_to(HUB_GUILD_POS) < 110.0:
		if chapter == 2:
			ch2_visited["guild"] = true
			ui_mode = "guild"
			_show_dialogue("Che Siti Wan Kembang", "che_siti", "Welcome to the Guild Hall! Every expedition needs 3 heroes. Recruit your NPC companions here, or heal your party.")
		elif chapter in [3, 4] and _total_dungeon_clears() >= 1:
			chapter = 4
			ui_mode = "guild"
			_show_dialogue("Che Siti Wan Kembang", "che_siti", "Urgent Quest! Si Tanggang captured Blacksmith Awang Sulung at Cursed Harbor! Accept to sail and rescue him.")
		elif chapter == 7:
			ui_mode = "guild"
			_show_dialogue("Che Siti Wan Kembang", "che_siti", "Pak Pandir vanished into the Puzzle Glade after losing a wager! Accept the villager quest to find him.")
		else:
			for h in heroes:
				h.hp = h.max_hp
				h.mp = h.max_mp
			_show_toast("Guild Fountain restored full Party HP & MP!")
		_sync_phones()
	elif pos.distance_to(HUB_MERCHANT_POS) < 110.0:
		if chapter == 2:
			ch2_visited["merchant"] = true
		if chapter == 5:
			ui_mode = "merchant"
			_show_dialogue("Mayang Selida", "mayang_selida", "Nenek Kebayan is cursing the village from Misty Woods! Shop for potions or accept the quest to burn her hut!")
		else:
			ui_mode = "merchant"
			_show_dialogue("Puteri Saadong", "puteri_saadong", "Welcome to my stall! Stock up on Enchanted Fruit, Geliga, Elves Mushrooms, and Dragon Hearts.")
		_sync_phones()
	elif pos.distance_to(HUB_BLACKSMITH_POS) < 110.0:
		if chapter == 2:
			ch2_visited["blacksmith"] = true
		ui_mode = "blacksmith"
		_show_dialogue("Awang Sulung", "awang_sulung", "Bring me Dungeon Gems & Gold! I can forge your Divine Keris, Grimoire, Bless Shield, or Holy Staff up to Level 5.")
		_sync_phones()
	elif pos.distance_to(HUB_SULTAN_POS) < 105.0 and chapter == 6:
		ui_mode = "guild"
		_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "The False King Raja Bersiong sits upon my throne in Istana Bersiong! Defeat him and reclaim the kingdom!")
		_sync_phones()
	elif pos.distance_to(HUB_PORTAL_POS) < 110.0:
		if chapter == 3:
			ui_mode = "dungeon-select"
			_show_dialogue("Batu Belah Portal", "sultan_mahmud", "Choose a training wing (Buragas, Pontianak, or Orang Bunian) & difficulty. Max 2 clears per wing!")
			_sync_phones()
		elif chapter == 10:
			_start_infinite_dungeon()

func _total_dungeon_clears() -> int:
	return int(dungeon_clears["buragas"]) + int(dungeon_clears["pontianak"]) + int(dungeon_clears["bunian"])

# ─── Chapter Combat Starters ────────────────────────────────────────────
func _start_ch3_dungeon(wing: String, diff: String) -> void:
	current_dungeon_wing = wing
	current_dungeon_diff = diff
	ui_mode = "explore"
	_hide_dialogue()
	_set_location("dungeon_interior", "Batu Belah Dungeon (%s - %s)" % [wing.capitalize(), diff.capitalize()])
	_place_heroes_bottom()
	var mult := 1.0 if diff == "easy" else (1.45 if diff == "medium" else 1.95)
	var ename := "Buragas" if wing == "buragas" else ("Pontianak" if wing == "pontianak" else "Orang Bunian")
	objective_text = "Chapter 3 Dungeon: Defeat 3 %s (%s)!" % [ename, diff.capitalize()]
	for i in range(3):
		_spawn_enemy(wing, ename, Vector2(390.0 + i * 250.0, 290.0), 85.0 * mult, 11.0 * mult, 115.0, false)
	_sync_phones()

func _start_chapter_quest() -> void:
	ui_mode = "explore"
	_hide_dialogue()
	sub_stage = 1
	if chapter == 4:
		_set_location("cursed_harbor", "Cursed Harbor - Stage 1/3")
		_place_heroes_bottom()
		objective_text = "Ch 4 (1/3): Clear 5 Minion Pirates at Cursed Harbor!"
		for i in range(5):
			_spawn_enemy("pirate", "Pirate Minion", Vector2(280.0 + i * 180.0, 275.0 + (i % 2) * 55.0), 85.0, 12.0, 118.0, false)
	elif chapter == 5:
		_set_location("misty_woods", "Nenek Kebayan's Gate - Stage 1/3")
		_place_heroes_bottom()
		objective_text = "Ch 5 (1/3): Clear 5 Penanggal at Nenek Kebayan's Gate!"
		for i in range(5):
			_spawn_enemy("penanggal", "Penanggal", Vector2(260.0 + i * 185.0, 265.0 + (i % 2) * 60.0), 95.0, 14.0, 130.0, false)
	elif chapter == 6:
		_set_location("istana_bersiong", "Istana Bersiong Gate - Stage 1/3")
		_place_heroes_bottom()
		objective_text = "Ch 6 (1/3): Clear 5 Possessed Guards at Castle Gate!"
		for i in range(5):
			_spawn_enemy("guard", "Possessed Guard", Vector2(260.0 + i * 185.0, 270.0 + (i % 2) * 50.0), 115.0, 16.0, 115.0, false)
	elif chapter == 7:
		_set_location("candi_exterior", "Pak Pandir's Puzzle Glade")
		_place_heroes_bottom()
		_spawn_npc("pak_pandir", "Pak Pandir", Vector2(640.0, 290.0))
		quiz_index = 0
		ui_mode = "quiz"
		objective_text = "Ch 7: Answer Pak Pandir's 3 Riddles (Math -> History -> Knowledge)!"
		_show_dialogue("Pak Pandir", "sultan_mahmud", "Solve my 3 puzzles on your phone to earn the villagers' blessing! Warning: a wrong answer costs 1 Life!")
	elif chapter == 8:
		_start_ch8_naga()
	elif chapter == 9:
		_start_ch9_ragnarok()
	_sync_phones()

func _start_ch8_naga() -> void:
	chapter = 8
	sub_stage = 1
	ui_mode = "explore"
	_set_location("tasik_chini", "Tasik Chini - Dragon Lake")
	_place_heroes_bottom()
	objective_text = "Ch 8 (Phase 1): Survive Naga Tasik Chini for 2 min until the Dragon tires!"
	var naga := _spawn_enemy("naga", "Naga Tasik Chini", Vector2(640.0, 295.0), 620.0, 18.0, 118.0, true)
	naga.naga_mode = true
	naga.naga_sustain_left = 120.0
	_show_dialogue("Naga Tasik Chini", "sultan_mahmud", "The ancient Dragon awakens! Endure its fury until it tires, then let your Swordsman strike the final blow!")
	_sync_phones()

func _start_ch9_ragnarok() -> void:
	chapter = 9
	sub_stage = 1
	ui_mode = "explore"
	_set_location("candi_exterior", "Forbidden Ragnarok Jungle")
	_place_heroes_bottom()
	objective_text = "Ch 9 Ragnarok: Swordsman vs Pak Belang/Sang Kelembai · Mage vs Bujang Senang/Sang Bedal!"
	var pb1 := _spawn_enemy("pak_belang", "Pak Belang", Vector2(320.0, 280.0), 185.0, 18.0, 138.0, false)
	pb1.target_role_lock = "swordsman"
	var pb2 := _spawn_enemy("pak_belang", "Pak Belang", Vector2(470.0, 310.0), 185.0, 18.0, 138.0, false)
	pb2.target_role_lock = "swordsman"
	var sk := _spawn_enemy("sang_kelembai", "Sang Kelembai", Vector2(640.0, 250.0), 240.0, 20.0, 100.0, true)
	sk.target_role_lock = "swordsman"
	var bs1 := _spawn_enemy("bujang_senang", "Bujang Senang", Vector2(820.0, 290.0), 180.0, 17.0, 128.0, false)
	bs1.target_role_lock = "mage"
	var bs2 := _spawn_enemy("bujang_senang", "Bujang Senang", Vector2(960.0, 320.0), 180.0, 17.0, 128.0, false)
	bs2.target_role_lock = "mage"
	var sb := _spawn_enemy("sang_bedal", "Sang Bedal", Vector2(1060.0, 270.0), 230.0, 19.0, 122.0, true)
	sb.target_role_lock = "mage"
	_show_toast("RAGNAROK! All jungle beasts went berserk!")
	_sync_phones()

func _start_infinite_dungeon() -> void:
	chapter = 10
	infinite_floor = 1
	ui_mode = "explore"
	_set_location("dungeon_interior", "Infinite Dungeon - Floor 1")
	_place_heroes_bottom()
	_show_dialogue("Pak Pandir", "sultan_mahmud", "Hehehe! The gate is sealed behind you—no escape! Let's see how many floors you survive!")
	_spawn_infinite_floor()

func _spawn_infinite_floor() -> void:
	_clear_combat_entities()
	location_name = "Infinite Dungeon - Floor %d" % infinite_floor
	objective_text = "Ch 10 Infinite Dungeon · Floor %d — Fight until all lives end!" % infinite_floor
	var pool := ["buragas", "pontianak", "bunian", "pirate", "penanggal", "orang_minyak", "vampire", "pak_belang"]
	var count := mini(7, 3 + infinite_floor / 2)
	var scale := 1.0 + float(infinite_floor - 1) * 0.25
	for i in range(count):
		var mk: String = pool[(infinite_floor + i) % pool.size()]
		_spawn_enemy(mk, mk.capitalize(), Vector2(240.0 + i * (800.0 / maxf(1.0, float(count))), 270.0 + (i % 2) * 60.0), 110.0 * scale, 14.0 * scale, 122.0, false)
	if infinite_floor % 3 == 0:
		_spawn_enemy("raja_bersiong", "Floor %d Boss" % infinite_floor, Vector2(640.0, 260.0), 320.0 * scale, 20.0 * scale, 118.0, true)
	_sync_phones()

func _handle_quiz_answer(choice_idx: int) -> void:
	var q: Dictionary = GameData.PAK_PANDIR_QUIZZES[quiz_index]
	if choice_idx == int(q["correct"]):
		_show_toast("Correct! Pak Pandir nods impressed!")
		quiz_index += 1
		if quiz_index >= GameData.PAK_PANDIR_QUIZZES.size():
			for h in heroes:
				h.lives += 1
				h.hp = h.max_hp
				h.mp = h.max_mp
				h.items["enchanted_fruit"] = int(h.items.get("enchanted_fruit", 0)) + 1
				h.items["geliga"] = int(h.items.get("geliga", 0)) + 1
				h.score += 200
			_show_toast("Villagers awarded +1 Life, Full HP & Potions! Onward to Tasik Chini!")
			_start_ch8_naga()
	else:
		for h in heroes:
			h.lives = maxi(1, h.lives - 1)
		_show_toast("Wrong answer! Each adventurer lost 1 Life—try again!")
	_sync_phones()

func _place_heroes_bottom() -> void:
	for i in range(heroes.size()):
		heroes[i].position = Vector2(520.0 + i * 115.0, 520.0)
		heroes[i].velocity = Vector2.ZERO

func _spawn_enemy(kind: String, ename: String, pos: Vector2, p_hp: float, p_dmg: float, p_spd: float, p_boss: bool) -> EnemyUnit:
	var e := EnemyUnit.new()
	e.setup(enemy_seq, kind, ename, p_hp, p_dmg, p_spd, p_boss)
	enemy_seq += 1
	e.position = pos
	ysort_world.add_child(e)
	enemies.append(e)
	return e

# ─── Combat Actions ─────────────────────────────────────────────────────
func _perform_hero_attack(hero: HeroUnit) -> void:
	if hero.dead_permanently or hero.respawn_timer > 0.0 or hero.atk_cd > 0.0:
		return
	hero.atk_cd = 0.36
	var col := Color(1.0, 0.85, 0.35) if hero.role == "swordsman" else Color(0.55, 0.85, 1.0)
	hero.trigger_slash_visual(col)
	var dmg := hero.get_effective_atk()

	if hero.role == "mage" or hero.role == "support":
		var dir := _aim_dir_for_hero(hero)
		_spawn_projectile(hero, dir, 460.0, dmg, Color(0.75, 0.45, 1.0) if hero.role == "mage" else Color(0.35, 0.95, 0.55), 14.0)
		return

	for i in range(enemies.size() - 1, -1, -1):
		var e := enemies[i]
		if e.position.distance_to(hero.position) <= (118.0 if e.is_boss else 92.0):
			_apply_hit_to_enemy(e, dmg, hero, (e.position - hero.position).normalized() * 24.0)

func _perform_hero_skill(hero: HeroUnit, slot: int) -> void:
	if hero.dead_permanently or hero.respawn_timer > 0.0 or not hero.skills_unlocked:
		return
	if slot == 2 and hero.skill2_cd > 0.0:
		return
	if slot == 3 and hero.skill3_cd > 0.0:
		return

	if slot == 2:
		hero.skill2_cd = hero.get_skill2_max_cd()
	else:
		hero.skill3_cd = hero.get_skill3_max_cd()

	var mult := 1.75 if slot == 2 else 2.65
	var dmg := hero.get_effective_atk() * mult
	hero.trigger_slash_visual(Color(1.0, 0.52, 0.18))

	if hero.role == "support":
		var heal_val := (45.0 if slot == 2 else 85.0) * (1.0 + float(hero.weapon_level - 1) * 0.2)
		for ally in heroes:
			ally.heal_amount(heal_val)
			if slot == 3:
				ally.shield_timer = 5.0
		_show_toast("%s cast %s (+%d HP)!" % [hero.hero_name, "Rapid Heal" if slot == 2 else "Holy Sanctuary", int(heal_val)])
	elif hero.role == "tank":
		for ally in heroes:
			ally.shield_timer = 4.5 if slot == 2 else 7.0
		for i in range(enemies.size() - 1, -1, -1):
			var e := enemies[i]
			if e.position.distance_to(hero.position) <= 170.0:
				e.stun_timer = 1.6
				_apply_hit_to_enemy(e, dmg * 0.85, hero, (e.position - hero.position).normalized() * 48.0)
	elif hero.role == "mage":
		var base_dir := _aim_dir_for_hero(hero)
		var fan := 3 if slot == 2 else 5
		for k in range(fan):
			var spread := (float(k) - float(fan - 1) * 0.5) * 0.24
			_spawn_projectile(hero, base_dir.rotated(spread), 510.0, dmg * 0.68, Color(0.32, 0.85, 1.0), 18.0)
	else:
		# Swordsman 360 Silat Whirlwind / Taming Sari Finisher
		for i in range(enemies.size() - 1, -1, -1):
			var e := enemies[i]
			if e.position.distance_to(hero.position) <= 185.0:
				_apply_hit_to_enemy(e, dmg, hero, (e.position - hero.position).normalized() * 44.0)

func _perform_hero_dodge(hero: HeroUnit) -> void:
	if hero.dead_permanently or hero.respawn_timer > 0.0 or hero.dodge_cd > 0.0:
		return
	hero.dodge_cd = 1.4
	hero.dodge_timer = 0.22
	var d := hero.input_vec.normalized() if hero.input_vec.length() > 0.1 else hero.facing_vec
	hero.dodge_vel = d * 560.0

func _use_consumable(hero: HeroUnit, iid: String) -> void:
	var count := int(hero.items.get(iid, 0))
	if count <= 0:
		return
	hero.items[iid] = count - 1
	if iid == "enchanted_fruit":
		hero.heal_amount(65.0)
		_show_toast("%s ate Enchanted Fruit (+65 HP)!" % hero.player_name)
	elif iid == "geliga":
		hero.skill2_cd = 0.0
		hero.skill3_cd = 0.0
		hero.mp = hero.max_mp
		_show_toast("%s used Geliga (Cooldowns Reset)!" % hero.player_name)
	elif iid == "elves_mushroom":
		for ally in heroes:
			ally.shield_timer = 6.0
			ally.heal_amount(30.0)
		_show_toast("%s used Elves Mushroom (Team Shield & Heal)!" % hero.player_name)
	_sync_phones()

func _aim_dir_for_hero(hero: HeroUnit) -> Vector2:
	var best_e: EnemyUnit = null
	var best_d := 520.0
	for e in enemies:
		var d := e.position.distance_to(hero.position)
		if d < best_d:
			best_d = d
			best_e = e
	if best_e != null:
		return (best_e.position - hero.position).normalized()
	return hero.facing_vec

func _spawn_projectile(hero: HeroUnit, dir: Vector2, spd: float, dmg: float, col: Color, rad: float) -> void:
	var node := ColorRect.new()
	node.color = col
	node.size = Vector2(rad, rad)
	node.position = hero.position - Vector2(rad * 0.5, rad * 0.5 + 18.0)
	fx_layer.add_child(node)
	projectiles.append({
		"node": node, "hero": hero, "enemy": false, "pos": hero.position,
		"vel": dir * spd, "dmg": dmg, "rad": rad, "life": 1.4
	})

func _spawn_enemy_bolt(e: EnemyUnit, dir: Vector2, spd: float, dmg: float, col: Color) -> void:
	var node := ColorRect.new()
	node.color = col
	node.size = Vector2(14, 14)
	node.position = e.position - Vector2(7, 22)
	fx_layer.add_child(node)
	projectiles.append({
		"node": node, "hero": null, "enemy": true, "pos": e.position,
		"vel": dir * spd, "dmg": dmg, "rad": 14.0, "life": 2.2
	})

func _spawn_danger_circle(pos: Vector2, radius: float, telegraph: float, dmg: float) -> void:
	var ring := Line2D.new()
	ring.width = 4.0
	ring.default_color = Color(0.96, 0.22, 0.22, 0.9)
	var pts := PackedVector2Array()
	for i in range(25):
		var a := float(i) / 24.0 * TAU
		pts.append(pos + Vector2(cos(a) * radius, sin(a) * radius * 0.72))
	ring.points = pts
	fx_layer.add_child(ring)
	danger_zones.append({"node": ring, "pos": pos, "rad": radius, "elapsed": 0.0, "telegraph": telegraph, "dmg": dmg})

func _apply_hit_to_enemy(e: EnemyUnit, dmg: float, hero: HeroUnit, knock: Vector2) -> void:
	var res := e.take_hit(dmg, hero.role, knock)
	if str(res["msg"]) != "":
		_show_toast(str(res["msg"]))
	if float(res["dealt"]) > 0.0:
		hero.score += int(maxf(2.0, float(res["dealt"]) * 0.4))
	if bool(res["killed"]):
		hero.score += 180 if e.is_boss else 45
		party_exp += 65 if e.is_boss else 22
		party_gold += 140 if e.is_boss else 32
		if party_exp >= party_level * 100:
			party_exp -= party_level * 100
			party_level += 1
			for h in heroes:
				h.max_hp += 15.0
				h.hp = h.max_hp
		enemies.erase(e)
		e.queue_free()
		if enemies.size() == 0:
			_on_stage_cleared()

# ─── Chapter Clear Progression (Exact 10-Chapter Excel Flow!) ───────────
func _on_stage_cleared() -> void:
	if chapter == 1:
		chapter = 2
		sub_stage = 0
		objective_text = "Chapter 2: Visit Guild Hall, Merchant & Blacksmith in Kampung Hub!"
		_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Well fought! Now visit the Guild Hall (hire companions), Merchant (potions), and Blacksmith (weapon forge).")
		_refresh_hub_beacons()
	elif chapter == 3:
		dungeon_clears[current_dungeon_wing] = int(dungeon_clears[current_dungeon_wing]) + 1
		for h in heroes:
			h.skills_unlocked = true
			h.gems += 2
			if current_dungeon_wing == "buragas" and h.role == "swordsman":
				h.base_atk += 4.0
			elif current_dungeon_wing == "pontianak" and (h.role == "tank" or h.role == "support"):
				h.max_hp += 20.0
			elif current_dungeon_wing == "bunian" and h.role == "mage":
				h.base_atk += 4.0
		_return_to_hub("Batu Belah Wing Cleared! Skills 2 & 3 Unlocked +2 Gems! Forge at Blacksmith or visit Guild for Ch 4!")
	elif chapter == 4:
		if sub_stage == 1:
			sub_stage = 2
			location_name = "Si Tanggang's Ship - Stage 2/3"
			objective_text = "Ch 4 (2/3): Clear 3 High-Rank Pirates aboard Si Tanggang's Ship!"
			for i in range(3):
				_spawn_enemy("pirate", "Ranked Pirate", Vector2(360.0 + i * 260.0, 290.0), 130.0, 15.0, 125.0, false)
		elif sub_stage == 2:
			sub_stage = 3
			location_name = "Si Tanggang's Ship - BOSS"
			objective_text = "Ch 4 (3/3): Defeat Boss Si Tanggang & rescue Awang Sulung!"
			_spawn_enemy("si_tanggang", "Si Tanggang", Vector2(640.0, 290.0), 340.0, 20.0, 120.0, true)
		else:
			for h in heroes:
				if h.role == "swordsman":
					h.bonus_crit = true
			party_gold += 220
			chapter = 5
			_return_to_hub("Awang Sulung rescued! Swordsman unlocked CRITICAL BASIC ATTACK! Talk to Merchant for Ch 5!")
	elif chapter == 5:
		if sub_stage == 1:
			sub_stage = 2
			location_name = "Nenek Kebayan's Yard - Stage 2/3"
			objective_text = "Ch 5 (2/3): Clear 2 Orang Minyak inside the Yard!"
			for i in range(2):
				_spawn_enemy("orang_minyak", "Orang Minyak", Vector2(460.0 + i * 360.0, 295.0), 160.0, 17.0, 142.0, false)
		elif sub_stage == 2:
			sub_stage = 3
			location_name = "Nenek Kebayan's Hut - BOSS"
			objective_text = "Ch 5 (3/3): Defeat Boss Nenek Kebayan and cleanse the hut!"
			_spawn_enemy("nenek_kebayan", "Nenek Kebayan", Vector2(640.0, 285.0), 390.0, 21.0, 115.0, true)
		else:
			for h in heroes:
				if h.role == "tank" or h.role == "support":
					h.bonus_heal_cd = true
			party_gold += 260
			chapter = 6
			_return_to_hub("Nenek Kebayan defeated! Tank/Support gained RAPID HEAL & REGEN! Talk to Sultan Mahmud Shah for Ch 6!")
	elif chapter == 6:
		if sub_stage == 1:
			sub_stage = 2
			location_name = "Istana Bersiong Hall - Stage 2/3"
			objective_text = "Ch 6 (2/3): Clear 3 Vampires inside the Castle!"
			for i in range(3):
				_spawn_enemy("vampire", "Castle Vampire", Vector2(360.0 + i * 260.0, 285.0), 175.0, 19.0, 138.0, false)
		elif sub_stage == 2:
			sub_stage = 3
			location_name = "Istana Bersiong Throne - BOSS"
			objective_text = "Ch 6 (3/3): Defeat False King Raja Bersiong!"
			_spawn_enemy("raja_bersiong", "Raja Bersiong", Vector2(640.0, 280.0), 460.0, 23.0, 126.0, true)
		else:
			for h in heroes:
				if h.role == "mage":
					h.bonus_mage_dmg = true
			party_gold += 300
			chapter = 7
			_return_to_hub("Sultan Mahmud Shah's throne reclaimed! Mage gained SPELL DMG BOOST! Visit Guild for Ch 7!")
	elif chapter == 8:
		for h in heroes:
			h.bonus_regen = true
			h.hp = h.max_hp
			h.score += 350
		_show_toast("NAGA TASIK CHINI SLAIN! Bonus HP Regen unlocked! Ragnarok begins!")
		_start_ch9_ragnarok()
	elif chapter == 9:
		for h in heroes:
			h.score += 450
		chapter = 10
		_return_to_hub("RAGNAROK CONQUERED! Pak Pandir awaits at the Purple Portal for Chapter 10: INFINITE DUNGEON!")
	elif chapter == 10:
		infinite_floor += 1
		party_gold += 100
		for h in heroes:
			h.score += 180
			h.heal_amount(35.0)
		_show_toast("Floor %d Cleared! Descending to Floor %d..." % [infinite_floor - 1, infinite_floor])
		_spawn_infinite_floor()
	_sync_phones()

func _return_to_hub(msg: String) -> void:
	_set_location("kampung_hub", "Kampung Town Hub")
	_spawn_hub_npcs()
	for i in range(heroes.size()):
		heroes[i].position = Vector2(540.0 + i * 100.0, 455.0)
		heroes[i].hp = heroes[i].max_hp
		heroes[i].mp = heroes[i].max_mp
	objective_text = msg
	_show_toast(msg)

# ─── Main 60fps Game Loop ───────────────────────────────────────────────
func _physics_process(delta: float) -> void:
	if game_finished:
		return
	if toast_timer > 0.0:
		toast_timer -= delta
		if toast_timer <= 0.0:
			toast_lbl.text = ""

	# NPC Companion AI (for Solo / Duo recruited companions & bots)
	for h in heroes:
		if h.is_npc and not h.dead_permanently and h.respawn_timer <= 0.0:
			_tick_npc_companion(h)
		h.tick_unit(delta, ARENA_BOUNDS)

	# Check all party lives exhausted -> Game Over
	var any_alive := false
	for h in heroes:
		if not h.dead_permanently:
			any_alive = true
			break
	if heroes.size() > 0 and not any_alive:
		var msg := "Masa Kembara Complete! Reached Chapter %d" % chapter
		if chapter == 10:
			msg = "Infinite Dungeon Ended on Floor %d!" % infinite_floor
		_finish_game(msg)
		return

	# Enemy AI & Boss Patterns
	var active_boss: EnemyUnit = null
	for e in enemies:
		if e.is_boss:
			active_boss = e
		var target := _pick_enemy_target(e)
		e.tick_enemy(delta, target, ARENA_BOUNDS)
		if target != null:
			var dist := e.position.distance_to(target.position)
			if dist < (78.0 if e.is_boss else 48.0) and e.atk_cd <= 0.0:
				e.atk_cd = 1.15
				target.take_damage(e.atk_dmg)
			if e.is_boss and e.special_cd <= 0.0:
				e.special_cd = 2.5
				_spawn_danger_circle(target.position, 74.0, 1.15, e.atk_dmg * 1.45)
				var shots := 6 if e.naga_mode else 4
				for k in range(shots):
					var a := float(k) / float(shots) * TAU
					_spawn_enemy_bolt(e, Vector2(cos(a), sin(a)), 260.0, e.atk_dmg * 0.85, Color(1.0, 0.35, 0.55))

	# Projectiles
	for i in range(projectiles.size() - 1, -1, -1):
		var pr: Dictionary = projectiles[i]
		pr["life"] = float(pr["life"]) - delta
		var pos: Vector2 = pr["pos"] + pr["vel"] * delta
		pr["pos"] = pos
		var node: ColorRect = pr["node"]
		node.position = pos - node.size * 0.5 - Vector2(0, 18)
		var kill := float(pr["life"]) <= 0.0 or not ARENA_BOUNDS.grow(60.0).has_point(pos)
		if not kill and bool(pr["enemy"]):
			for h in heroes:
				if not h.dead_permanently and h.respawn_timer <= 0.0 and h.position.distance_to(pos) < 26.0:
					h.take_damage(float(pr["dmg"]))
					kill = true
					break
		elif not kill and pr["hero"] != null:
			for j in range(enemies.size() - 1, -1, -1):
				var en := enemies[j]
				if en.position.distance_to(pos) < (42.0 if en.is_boss else 28.0):
					_apply_hit_to_enemy(en, float(pr["dmg"]), pr["hero"], (pr["vel"] as Vector2).normalized() * 14.0)
					kill = true
					break
		if kill:
			node.queue_free()
			projectiles.remove_at(i)

	# Telegraphed Crimson Danger Zones
	for i in range(danger_zones.size() - 1, -1, -1):
		var dz: Dictionary = danger_zones[i]
		dz["elapsed"] = float(dz["elapsed"]) + delta
		if float(dz["elapsed"]) >= float(dz["telegraph"]):
			var center: Vector2 = dz["pos"]
			var r: float = float(dz["rad"])
			for h in heroes:
				if not h.dead_permanently and h.respawn_timer <= 0.0 and h.position.distance_to(center) <= r:
					h.take_damage(float(dz["dmg"]))
			dz["node"].queue_free()
			danger_zones.remove_at(i)

	# Update Stardew HUD
	objective_lbl.text = "%s\n%s" % [GameData.CHAPTER_TITLES.get(chapter, "Masa Kembara"), objective_text]
	top_plaque_lbl.text = "Masa Kembara · LV %d\nEXP %d/%d · Gold: %d G" % [party_level, party_exp, party_level * 100, party_gold]

	if active_boss != null:
		boss_bar_panel.visible = true
		var suffix := ""
		if active_boss.naga_mode:
			if not active_boss.naga_tired:
				suffix = " · Survive %ds!" % int(ceilf(active_boss.naga_sustain_left))
			elif active_boss.naga_finisher_only:
				suffix = " · SWORDSMAN FINISH!"
			else:
				suffix = " · TIRED! ATTACK!"
		boss_name_lbl.text = "%s (%d/%d)%s" % [active_boss.display_name, int(active_boss.hp), int(active_boss.max_hp), suffix]
		boss_bar_fill.size.x = 468.0 * clampf(active_boss.hp / maxf(1.0, active_boss.max_hp), 0.0, 1.0)
	else:
		boss_bar_panel.visible = false

	sync_acc += delta
	if sync_acc >= 0.14:
		sync_acc = 0.0
		_rebuild_party_hud()
		_sync_phones()

func _tick_npc_companion(npc: HeroUnit) -> void:
	if enemies.size() == 0:
		# Follow Player 1 cleanly in Kampung Hub!
		if heroes.size() > 0:
			var lead := heroes[0]
			var diff := (lead.position + Vector2(-58.0 if npc.role == "mage" else 58.0, 26.0)) - npc.position
			npc.input_vec = diff.normalized() if diff.length() > 38.0 else Vector2.ZERO
		return

	# In combat: heal injured allies if support, else engage target enemy
	if npc.role == "support" and npc.skills_unlocked and npc.skill2_cd <= 0.0:
		for ally in heroes:
			if not ally.dead_permanently and ally.hp < ally.max_hp * 0.65:
				_perform_hero_skill(npc, 2)
				return

	var target: EnemyUnit = enemies[0]
	var best_d := 9999.0
	for e in enemies:
		if e.target_role_lock == npc.role:
			target = e
			break
		var d := e.position.distance_to(npc.position)
		if d < best_d:
			best_d = d
			target = e
	var to_e := target.position - npc.position
	var desired := 175.0 if (npc.role == "mage" or npc.role == "support") else 62.0
	npc.input_vec = to_e.normalized() if to_e.length() > desired else Vector2.ZERO
	if to_e.length() <= desired + 50.0:
		_perform_hero_attack(npc)
		if npc.skills_unlocked and npc.skill2_cd <= 0.0:
			_perform_hero_skill(npc, 2)

func _pick_enemy_target(e: EnemyUnit) -> HeroUnit:
	var best: HeroUnit = null
	var best_d := 99999.0
	for h in heroes:
		if h.dead_permanently or h.respawn_timer > 0.0:
			continue
		if e.target_role_lock != "" and h.role == e.target_role_lock:
			return h
		var d := h.position.distance_to(e.position)
		if d < best_d:
			best_d = d
			best = h
	return best

func _rebuild_party_hud() -> void:
	for c in party_hud_box.get_children():
		c.queue_free()
	for h in heroes:
		var lbl := Label.new()
		lbl.text = "%s · HP %d/%d · ♥%d" % [h.hero_name, int(h.hp), int(h.max_hp), h.lives]
		lbl.add_theme_font_size_override("font_size", 12)
		lbl.add_theme_color_override("font_color", Color(1, 0.96, 0.86) if not h.dead_permanently else Color(0.7, 0.4, 0.4))
		lbl.add_theme_color_override("font_outline_color", Color(0.06, 0.06, 0.1))
		lbl.add_theme_constant_override("outline_size", 3)
		party_hud_box.add_child(lbl)

func _find_hero(pid: String) -> HeroUnit:
	for h in heroes:
		if h.player_id == pid:
			return h
	return null

func _get_interact_label(hero: HeroUnit) -> String:
	if location_key != "kampung_hub":
		return ""
	if hero.position.distance_to(HUB_GUILD_POS) < 110.0:
		return "Talk: Guild Hall"
	if hero.position.distance_to(HUB_MERCHANT_POS) < 110.0:
		return "Talk: Merchant"
	if hero.position.distance_to(HUB_BLACKSMITH_POS) < 110.0:
		return "Talk: Blacksmith"
	if hero.position.distance_to(HUB_SULTAN_POS) < 105.0 and chapter == 6:
		return "Talk: Sultan Mahmud"
	if hero.position.distance_to(HUB_PORTAL_POS) < 110.0 and (chapter == 3 or chapter == 10):
		return "Enter Dungeon Portal"
	return ""

func _sync_phones() -> void:
	var summary: Array = []
	for h in heroes:
		summary.append({
			"name": h.player_name, "heroName": h.hero_name, "role": h.role,
			"hp": int(h.hp), "maxHp": int(h.max_hp), "lives": h.lives, "isNpc": h.is_npc
		})

	var active_boss: EnemyUnit = null
	for e in enemies:
		if e.is_boss:
			active_boss = e
			break

	var quiz_payload = null
	if ui_mode == "quiz" and quiz_index < GameData.PAK_PANDIR_QUIZZES.size():
		var q: Dictionary = GameData.PAK_PANDIR_QUIZZES[quiz_index]
		quiz_payload = {
			"stage": q["stage"], "category": q["category"],
			"question": q["question"], "choices": q["choices"]
		}

	var states: Dictionary = {}
	for h in heroes:
		if h.is_npc:
			continue
		var s2_max := h.get_skill2_max_cd()
		var s3_max := h.get_skill3_max_cd()
		states[h.player_id] = {
			"gameId": "masa-kembara",
			"slotRole": h.slot_role,
			"chapter": chapter,
			"chapterTitle": GameData.CHAPTER_TITLES.get(chapter, "Masa Kembara"),
			"locationName": location_name,
			"objectiveText": objective_text,
			"uiMode": ui_mode,
			"heroId": h.hero_id if selected_heroes_map.has(h.player_id) else null,
			"heroName": h.hero_name,
			"heroRole": h.role,
			"weaponName": h.weapon_name,
			"weaponLevel": h.weapon_level,
			"hp": int(h.hp), "maxHp": int(h.max_hp),
			"mp": int(h.mp), "maxMp": int(h.max_mp),
			"lives": h.lives, "gold": party_gold, "gems": h.gems, "level": party_level,
			"skillsUnlocked": h.skills_unlocked,
			"skill2CdRatio": clampf(1.0 - h.skill2_cd / maxf(0.1, s2_max), 0.0, 1.0),
			"skill3CdRatio": clampf(1.0 - h.skill3_cd / maxf(0.1, s3_max), 0.0, 1.0),
			"dodgeReady": h.dodge_cd <= 0.0,
			"items": h.items,
			"interactLabel": _get_interact_label(h),
			"dialogueSpeaker": active_dialogue_speaker,
			"dialogueText": active_dialogue_text,
			"needCompanionChoice": heroes.size() < 3,
			"dungeonClears": dungeon_clears,
			"quiz": quiz_payload,
			"bossName": active_boss.display_name if active_boss != null else "",
			"bossHpPct": int(roundf(active_boss.hp / maxf(1.0, active_boss.max_hp) * 100.0)) if active_boss != null else 0,
			"nagaTimerSec": int(ceilf(active_boss.naga_sustain_left)) if (active_boss != null and active_boss.naga_mode and not active_boss.naga_tired) else 0,
			"nagaFinisherReady": active_boss != null and active_boss.naga_mode and active_boss.naga_finisher_only,
			"infiniteFloor": infinite_floor,
			"score": h.score,
			"partySummary": summary
		}

	for sid in spectator_ids:
		states[sid] = {
			"gameId": "masa-kembara", "slotRole": "spectator",
			"chapter": chapter, "chapterTitle": GameData.CHAPTER_TITLES.get(chapter, "Masa Kembara"),
			"locationName": location_name, "objectiveText": objective_text,
			"uiMode": ui_mode, "heroId": null, "heroName": "Spectator", "heroRole": null,
			"weaponName": "", "weaponLevel": 1, "hp": 0, "maxHp": 100, "mp": 0, "maxMp": 100,
			"lives": 0, "gold": party_gold, "gems": 0, "level": party_level,
			"skillsUnlocked": false, "skill2CdRatio": 0.0, "skill3CdRatio": 0.0, "dodgeReady": false,
			"items": {"enchanted_fruit": 0, "geliga": 0, "elves_mushroom": 0, "dragon_heart": 0},
			"bossName": active_boss.display_name if active_boss != null else "",
			"bossHpPct": int(roundf(active_boss.hp / maxf(1.0, active_boss.max_hp) * 100.0)) if active_boss != null else 0,
			"infiniteFloor": infinite_floor, "score": 0, "partySummary": summary
		}

	bridge.send_to_host("state", {"states": states})

func _finish_game(headline: String) -> void:
	if game_finished:
		return
	game_finished = true
	ui_mode = "gameover"
	var scores: Dictionary = {}
	for h in heroes:
		if not h.is_npc:
			scores[h.player_id] = {
				"points": maxi(120, h.score + chapter * 50),
				"badge": "%s · Ch.%d" % [h.hero_name, chapter]
			}
	for sid in spectator_ids:
		scores[sid] = {"points": 80, "badge": "👀 Kampung Witness"}
	bridge.send_to_host("finish", {"headline": headline, "scores": scores})

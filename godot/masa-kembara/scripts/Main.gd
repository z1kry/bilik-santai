extends Node2D

const OVERWORLD_SIZE := Vector2(3840.0, 2160.0)
const OVERWORLD_BOUNDS := Rect2(70.0, 120.0, 3700.0, 1960.0)
const DUNGEON_SIZE := Vector2(1920.0, 1080.0)
const DUNGEON_BOUNDS := Rect2(120.0, 160.0, 1680.0, 820.0)

# Kampung Town Hub Landmark Positions (NW of 3840x2160 Overworld)
const HUB_SPAWN_POS := Vector2(815.0, 500.0)
const HUB_GUILD_POS := Vector2(840.0, 325.0)
const HUB_SULTAN_POS := Vector2(705.0, 455.0)
const HUB_MERCHANT_POS := Vector2(955.0, 425.0)
const HUB_BLACKSMITH_POS := Vector2(1145.0, 555.0)

# Open World Landmark Anchors
const OW_BATU_BELAH_POS := Vector2(1820.0, 415.0)
const OW_HARBOUR_POS := Vector2(3040.0, 470.0)
const OW_MISTY_WOODS_POS := Vector2(1980.0, 1060.0)
const OW_ISTANA_POS := Vector2(3260.0, 1060.0)
const OW_PUZZLE_GLADE_POS := Vector2(590.0, 1740.0)
const OW_TASIK_CHINI_POS := Vector2(1960.0, 1740.0)
const OW_RAGNAROK_POS := Vector2(3220.0, 1750.0)

# Batu Belah 4-Chamber Interior Anchors (1920x1080)
const DG_EXIT_POS := Vector2(185.0, 315.0)
const DG_BURAGAS_POS := Vector2(490.0, 315.0)
const DG_PONTIANAK_POS := Vector2(1420.0, 315.0)
const DG_BUNIAN_POS := Vector2(465.0, 820.0)
const DG_INFINITE_DOOR_POS := Vector2(1610.0, 785.0)

var bridge: WebBridge
var camera: Camera2D
var backdrop: Sprite2D
var fx_layer: Node2D
var ysort_world: Node2D

var npc_nodes: Array[Node2D] = []
var beacon_nodes: Array[Node2D] = []
var world_drops: Array[Dictionary] = []
var world_chests: Array[Dictionary] = []
var floating_texts: Array[Dictionary] = []

var heroes: Array[HeroUnit] = []
var enemies: Array[EnemyUnit] = []
var projectiles: Array[Dictionary] = []
var danger_zones: Array[Dictionary] = []
var spectator_ids: Array[String] = []

var world_zone: String = "overworld" # "overworld" or "batu_belah"
var current_region_id: String = "kampung_hub"
var current_region_name: String = "Kampung Town Hub"
var chapter: int = 1
var sub_stage: int = 0
var quest_accepted: bool = false
var objective_text: String = "Select your Malaysian Heroes on your phone!"
var ui_mode: String = "hero-select"

var active_dialogue_speaker: String = "Sultan Mahmud Shah"
var active_dialogue_portrait: String = "sultan_mahmud"
var active_dialogue_text: String = "Welcome to Masa Kembara! Choose your Malaysian hero on your phone to begin."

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
var pulse_t: float = 0.0

# HUD Nodes
var hud_layer: CanvasLayer
var top_plaque_lbl: Label
var objective_lbl: Label
var region_banner_panel: PanelContainer
var region_banner_lbl: Label
var region_banner_timer: float = 0.0
var boss_bar_panel: PanelContainer
var boss_name_lbl: Label
var boss_bar_fill: ColorRect
var dialogue_panel: PanelContainer
var dialogue_portrait: TextureRect
var dialogue_speaker_lbl: Label
var dialogue_body_lbl: Label
var hotbar_panel: PanelContainer
var hotbar_slots: Array[Dictionary] = []
var party_hud_box: VBoxContainer
var toast_lbl: Label
var toast_timer: float = 0.0

# Overworld Mini-Map HUD Nodes
var minimap_panel: PanelContainer
var minimap_tex: TextureRect
var minimap_canvas: Control
var minimap_quest_dot: ColorRect
var minimap_hero_dots: Array[ColorRect] = []

func _ready() -> void:
	bridge = WebBridge.new()
	add_child(bridge)
	bridge.host_message.connect(_on_host_message)

	backdrop = Sprite2D.new()
	backdrop.centered = false
	backdrop.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	add_child(backdrop)

	fx_layer = Node2D.new()
	add_child(fx_layer)

	ysort_world = Node2D.new()
	ysort_world.y_sort_enabled = true
	add_child(ysort_world)

	camera = Camera2D.new()
	camera.position = HUB_SPAWN_POS
	camera.position_smoothing_enabled = true
	camera.position_smoothing_speed = 6.5
	add_child(camera)
	camera.make_current()

	_build_stardew_hud()
	_enter_overworld(HUB_SPAWN_POS)

	if not OS.has_feature("web"):
		_init_room([{"id": "local_1", "name": "Zikry", "isBot": false}])

func _active_bounds() -> Rect2:
	return OVERWORLD_BOUNDS if world_zone == "overworld" else DUNGEON_BOUNDS

# ─── Warm Stardew Wooden HUD, Live Mini-Map & Weapon/Item Hotbar ────────
func _build_stardew_hud() -> void:
	hud_layer = CanvasLayer.new()
	add_child(hud_layer)

	var wood_style := _make_wood_panel(Color(0.96, 0.87, 0.68, 0.96), Color(0.45, 0.25, 0.11))

	# Top-Left Chapter & Objective Plaque
	var obj_panel := PanelContainer.new()
	obj_panel.add_theme_stylebox_override("panel", wood_style)
	obj_panel.position = Vector2(14, 12)
	obj_panel.custom_minimum_size = Vector2(455, 58)
	hud_layer.add_child(obj_panel)

	objective_lbl = Label.new()
	objective_lbl.add_theme_font_size_override("font_size", 14)
	objective_lbl.add_theme_color_override("font_color", Color(0.22, 0.12, 0.05))
	objective_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD
	obj_panel.add_child(objective_lbl)

	# Party HP Strip directly below Objective Plaque
	party_hud_box = VBoxContainer.new()
	party_hud_box.position = Vector2(16, 78)
	party_hud_box.add_theme_constant_override("separation", 3)
	hud_layer.add_child(party_hud_box)

	# Top-Right Wooden-Framed Overworld Mini-Map
	minimap_panel = PanelContainer.new()
	minimap_panel.add_theme_stylebox_override("panel", _make_wood_panel(Color(0.32, 0.18, 0.08, 0.96), Color(0.88, 0.72, 0.42)))
	minimap_panel.position = Vector2(1032, 12)
	minimap_panel.custom_minimum_size = Vector2(234, 136)
	hud_layer.add_child(minimap_panel)

	minimap_canvas = Control.new()
	minimap_canvas.custom_minimum_size = Vector2(220, 124)
	minimap_panel.add_child(minimap_canvas)

	minimap_tex = TextureRect.new()
	minimap_tex.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	minimap_tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	minimap_tex.stretch_mode = TextureRect.STRETCH_SCALE
	minimap_tex.position = Vector2.ZERO
	minimap_tex.size = Vector2(220, 124)
	if ResourceLoader.exists("res://assets/maps/overworld_minimap.jpg"):
		minimap_tex.texture = load("res://assets/maps/overworld_minimap.jpg")
	minimap_canvas.add_child(minimap_tex)

	minimap_quest_dot = ColorRect.new()
	minimap_quest_dot.color = Color(1.0, 0.85, 0.18)
	minimap_quest_dot.size = Vector2(10, 10)
	minimap_canvas.add_child(minimap_quest_dot)

	for i in range(3):
		var dot := ColorRect.new()
		dot.color = Color(0.15, 0.92, 1.0) if i == 0 else Color(0.35, 1.0, 0.45)
		dot.size = Vector2(7, 7)
		dot.visible = false
		minimap_canvas.add_child(dot)
		minimap_hero_dots.append(dot)

	# LV / EXP / Gold / Gems Plaque right beneath Mini-Map
	var right_panel := PanelContainer.new()
	right_panel.add_theme_stylebox_override("panel", wood_style)
	right_panel.position = Vector2(1032, 154)
	right_panel.custom_minimum_size = Vector2(234, 54)
	hud_layer.add_child(right_panel)

	top_plaque_lbl = Label.new()
	top_plaque_lbl.add_theme_font_size_override("font_size", 13)
	top_plaque_lbl.add_theme_color_override("font_color", Color(0.22, 0.12, 0.05))
	right_panel.add_child(top_plaque_lbl)

	# Top-Center Region Entry Banner
	region_banner_panel = PanelContainer.new()
	region_banner_panel.add_theme_stylebox_override("panel", _make_wood_panel(Color(0.14, 0.10, 0.07, 0.92), Color(0.95, 0.78, 0.32)))
	region_banner_panel.position = Vector2(490, 14)
	region_banner_panel.custom_minimum_size = Vector2(360, 40)
	region_banner_panel.visible = false
	hud_layer.add_child(region_banner_panel)

	region_banner_lbl = Label.new()
	region_banner_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	region_banner_lbl.add_theme_font_size_override("font_size", 15)
	region_banner_lbl.add_theme_color_override("font_color", Color(1.0, 0.92, 0.62))
	region_banner_panel.add_child(region_banner_lbl)

	# Boss Health Bar (Top-Center)
	boss_bar_panel = PanelContainer.new()
	boss_bar_panel.add_theme_stylebox_override("panel", _make_wood_panel(Color(0.18, 0.06, 0.1, 0.94), Color(0.96, 0.74, 0.24)))
	boss_bar_panel.position = Vector2(490, 62)
	boss_bar_panel.custom_minimum_size = Vector2(460, 48)
	boss_bar_panel.visible = false
	hud_layer.add_child(boss_bar_panel)

	var boss_vb := VBoxContainer.new()
	boss_bar_panel.add_child(boss_vb)
	boss_name_lbl = Label.new()
	boss_name_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	boss_name_lbl.add_theme_font_size_override("font_size", 14)
	boss_name_lbl.add_theme_color_override("font_color", Color(1.0, 0.92, 0.68))
	boss_vb.add_child(boss_name_lbl)

	var bar_bg := ColorRect.new()
	bar_bg.color = Color(0.08, 0.03, 0.05)
	bar_bg.custom_minimum_size = Vector2(436, 13)
	boss_vb.add_child(bar_bg)

	boss_bar_fill = ColorRect.new()
	boss_bar_fill.color = Color(0.94, 0.2, 0.28)
	boss_bar_fill.position = Vector2(2, 2)
	boss_bar_fill.size = Vector2(432, 9)
	bar_bg.add_child(boss_bar_fill)

	# Bottom-Center Stardew Wooden Weapon & Consumable Hotbar
	hotbar_panel = PanelContainer.new()
	hotbar_panel.add_theme_stylebox_override("panel", _make_wood_panel(Color(0.84, 0.65, 0.40, 0.95), Color(0.38, 0.20, 0.08)))
	hotbar_panel.position = Vector2(416, 636)
	hotbar_panel.custom_minimum_size = Vector2(448, 70)
	hud_layer.add_child(hotbar_panel)

	var hb_row := HBoxContainer.new()
	hb_row.add_theme_constant_override("separation", 8)
	hotbar_panel.add_child(hb_row)

	var default_icons := ["weapon_swordsman_1", "item_enchanted_fruit", "item_geliga", "item_elves_mushroom", "item_dragon_heart", "drop_gem"]
	for i in range(6):
		var slot_box := PanelContainer.new()
		slot_box.add_theme_stylebox_override("panel", _make_wood_panel(Color(0.97, 0.90, 0.74, 0.98), Color(0.48, 0.28, 0.12)))
		slot_box.custom_minimum_size = Vector2(62, 56)
		hb_row.add_child(slot_box)

		var ctrl := Control.new()
		ctrl.custom_minimum_size = Vector2(50, 46)
		slot_box.add_child(ctrl)

		var tex := TextureRect.new()
		tex.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		tex.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tex.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		tex.position = Vector2(5, 1)
		tex.size = Vector2(40, 38)
		var ipath := "res://assets/items/%s.png" % default_icons[i]
		if ResourceLoader.exists(ipath):
			tex.texture = load(ipath)
		ctrl.add_child(tex)

		var qty_lbl := Label.new()
		qty_lbl.position = Vector2(0, 30)
		qty_lbl.size = Vector2(50, 16)
		qty_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
		qty_lbl.add_theme_font_size_override("font_size", 11)
		qty_lbl.add_theme_color_override("font_color", Color(0.20, 0.10, 0.04))
		qty_lbl.add_theme_color_override("font_outline_color", Color(1.0, 0.96, 0.85))
		qty_lbl.add_theme_constant_override("outline_size", 3)
		ctrl.add_child(qty_lbl)
		hotbar_slots.append({"tex": tex, "lbl": qty_lbl})

	# Bottom-Center Stardew Portrait Dialogue Box
	dialogue_panel = PanelContainer.new()
	dialogue_panel.add_theme_stylebox_override("panel", wood_style)
	dialogue_panel.position = Vector2(210, 566)
	dialogue_panel.custom_minimum_size = Vector2(820, 118)
	hud_layer.add_child(dialogue_panel)

	var dlg_hb := HBoxContainer.new()
	dlg_hb.add_theme_constant_override("separation", 14)
	dialogue_panel.add_child(dlg_hb)

	dialogue_portrait = TextureRect.new()
	dialogue_portrait.custom_minimum_size = Vector2(92, 92)
	dialogue_portrait.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	dialogue_portrait.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	dialogue_portrait.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	dlg_hb.add_child(dialogue_portrait)

	var dlg_vb := VBoxContainer.new()
	dlg_vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dlg_hb.add_child(dlg_vb)

	dialogue_speaker_lbl = Label.new()
	dialogue_speaker_lbl.add_theme_font_size_override("font_size", 17)
	dialogue_speaker_lbl.add_theme_color_override("font_color", Color(0.55, 0.22, 0.06))
	dlg_vb.add_child(dialogue_speaker_lbl)

	dialogue_body_lbl = Label.new()
	dialogue_body_lbl.add_theme_font_size_override("font_size", 15)
	dialogue_body_lbl.add_theme_color_override("font_color", Color(0.20, 0.11, 0.04))
	dialogue_body_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD
	dlg_vb.add_child(dialogue_body_lbl)

	# Floating Center Toast
	toast_lbl = Label.new()
	toast_lbl.position = Vector2(240, 118)
	toast_lbl.size = Vector2(800, 34)
	toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	toast_lbl.add_theme_font_size_override("font_size", 18)
	toast_lbl.add_theme_color_override("font_color", Color(1.0, 0.94, 0.56))
	toast_lbl.add_theme_color_override("font_outline_color", Color(0.08, 0.05, 0.12))
	toast_lbl.add_theme_constant_override("outline_size", 5)
	hud_layer.add_child(toast_lbl)

func _make_wood_panel(bg: Color, border: Color) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(3)
	sb.set_corner_radius_all(8)
	sb.content_margin_left = 10
	sb.content_margin_right = 10
	sb.content_margin_top = 6
	sb.content_margin_bottom = 6
	return sb

func _show_dialogue(speaker: String, portrait_key: String, body: String) -> void:
	active_dialogue_speaker = speaker
	active_dialogue_portrait = portrait_key
	active_dialogue_text = body
	dialogue_panel.visible = true
	hotbar_panel.visible = false
	dialogue_speaker_lbl.text = speaker + ":"
	dialogue_body_lbl.text = "\"%s\"" % body
	var ppath := "res://assets/portraits/%s.png" % portrait_key
	if ResourceLoader.exists(ppath):
		dialogue_portrait.texture = load(ppath)

func _hide_dialogue() -> void:
	dialogue_panel.visible = false
	hotbar_panel.visible = true

func _show_toast(msg: String, dur: float = 3.2) -> void:
	toast_lbl.text = msg
	toast_timer = dur

func _show_region_banner(title: String, rec_lv: int) -> void:
	region_banner_lbl.text = "%s  ·  Rec. Lv.%d" % [title, rec_lv]
	region_banner_panel.visible = true
	region_banner_timer = 3.4

# ─── Seamless Overworld & Batu Belah 4-Chamber Dungeon Builders ─────────
func _clear_zone_entities() -> void:
	for n in npc_nodes:
		n.queue_free()
	npc_nodes.clear()
	for b in beacon_nodes:
		b.queue_free()
	beacon_nodes.clear()
	for e in enemies:
		e.queue_free()
	enemies.clear()
	for pr in projectiles:
		(pr["node"] as Node).queue_free()
	projectiles.clear()
	for dz in danger_zones:
		(dz["node"] as Node).queue_free()
	danger_zones.clear()
	for d in world_drops:
		(d["node"] as Node).queue_free()
	world_drops.clear()
	for c in world_chests:
		(c["node"] as Node).queue_free()
	world_chests.clear()

func _enter_overworld(spawn_pos: Vector2) -> void:
	_clear_zone_entities()
	world_zone = "overworld"
	if ResourceLoader.exists("res://assets/maps/overworld.jpg"):
		backdrop.texture = load("res://assets/maps/overworld.jpg")
	backdrop.scale = Vector2(2.0, 2.0)

	camera.limit_left = 0
	camera.limit_top = 0
	camera.limit_right = int(OVERWORLD_SIZE.x)
	camera.limit_bottom = int(OVERWORLD_SIZE.y)
	minimap_panel.visible = true

	for i in range(heroes.size()):
		heroes[i].position = spawn_pos + Vector2((i - 1) * 52.0, 18.0 * i)
	camera.position = spawn_pos

	# Spawn Authentic Town Hub NPCs (Real Extracted 4-Dir Sprites!)
	_spawn_npc("che_siti", "Guild: Che Siti Wan Kembang", HUB_GUILD_POS)
	_spawn_npc("sultan_mahmud", "Sultan Mahmud Shah", HUB_SULTAN_POS)
	_spawn_npc("puteri_saadong", "Merchant: Puteri Saadong", HUB_MERCHANT_POS)
	_spawn_npc("awang_sulung", "Blacksmith: Awang Sulung", HUB_BLACKSMITH_POS)
	_spawn_npc("pak_pandir", "Pak Pandir (Quiz Glade)", OW_PUZZLE_GLADE_POS)

	# Spawn Open World Landmarks & Drop Chests across all 8 regions!
	_spawn_beacon(OW_BATU_BELAH_POS, "Batu Belah Cavern", Color(0.75, 0.35, 1.0))
	_spawn_beacon(HUB_GUILD_POS + Vector2(0, 28), "Guild Hall", Color(1.0, 0.85, 0.25))
	_spawn_beacon(HUB_MERCHANT_POS + Vector2(0, 28), "Merchant Stall", Color(0.25, 0.92, 0.55))
	_spawn_beacon(HUB_BLACKSMITH_POS + Vector2(0, 28), "Blacksmith Forge", Color(1.0, 0.52, 0.18))

	var chest_spots := [
		Vector2(540.0, 960.0),    # Sawah Padi
		Vector2(1580.0, 480.0),   # Batu Belah Bridge
		Vector2(2880.0, 390.0),   # Cursed Harbour Beach
		Vector2(2260.0, 1020.0),  # Misty Bamboo Woods
		Vector2(3020.0, 1140.0),  # Istana Bersiong Steps
		Vector2(340.0, 1520.0),   # Puzzle Glade Corner
		Vector2(2180.0, 1660.0),  # Tasik Chini Pier
		Vector2(3420.0, 1880.0),  # Ragnarok Jungle Banyan
	]
	for idx in range(chest_spots.size()):
		_spawn_drop_chest(chest_spots[idx], idx + 1)

	# Populate Soft-Guided Roaming Regional Monsters so the Open World feels alive!
	_spawn_roaming_overworld_mobs()
	_detect_current_region(true)

func _spawn_roaming_overworld_mobs() -> void:
	# Batu Belah Ridge (Lv.2)
	_spawn_enemy("buragas", "Wild Buragas", Vector2(1680, 560), 75.0, 9.0, 102.0, false, true, "batu_belah_ext")
	_spawn_enemy("buragas", "Wild Buragas", Vector2(2040, 520), 75.0, 9.0, 102.0, false, true, "batu_belah_ext")
	# Cursed Harbour (Lv.4)
	_spawn_enemy("pirate", "Harbour Pirate", Vector2(2920, 470), 115.0, 13.0, 118.0, false, true, "cursed_harbour")
	_spawn_enemy("pirate", "Ranked Pirate", Vector2(3190, 540), 130.0, 15.0, 122.0, false, true, "cursed_harbour")
	# Misty Bamboo Woods (Lv.5)
	_spawn_enemy("penanggal", "Misty Penanggal", Vector2(1820, 1020), 135.0, 15.0, 132.0, false, true, "misty_woods")
	_spawn_enemy("orang_minyak", "Orang Minyak", Vector2(2160, 1100), 155.0, 16.0, 138.0, false, true, "misty_woods")
	# Istana Bersiong (Lv.6)
	_spawn_enemy("guard", "Possessed Guard", Vector2(3080, 1020), 170.0, 18.0, 124.0, false, true, "istana_bersiong")
	_spawn_enemy("vampire", "Castle Vampire", Vector2(3420, 1080), 185.0, 19.0, 138.0, false, true, "istana_bersiong")
	# Berserk Ragnarok Jungle (Lv.9)
	_spawn_enemy("pak_belang", "Jungle Pak Belang", Vector2(3140, 1680), 250.0, 22.0, 148.0, false, true, "ragnarok_jungle")

func _enter_batu_belah_dungeon() -> void:
	_clear_zone_entities()
	world_zone = "batu_belah"
	current_region_id = "batu_belah_dungeon"
	current_region_name = "Batu Belah 4-Chamber Dungeon"
	if ResourceLoader.exists("res://assets/maps/batu_belah_dungeon.jpg"):
		backdrop.texture = load("res://assets/maps/batu_belah_dungeon.jpg")
	backdrop.scale = Vector2(1.2, 1.2)

	camera.limit_left = 0
	camera.limit_top = 0
	camera.limit_right = int(DUNGEON_SIZE.x)
	camera.limit_bottom = int(DUNGEON_SIZE.y)
	minimap_panel.visible = false

	for i in range(heroes.size()):
		heroes[i].position = DG_EXIT_POS + Vector2(60.0 + i * 36.0, 10.0)
	camera.position = DG_BURAGAS_POS

	# Exit Portal back to Open World
	_spawn_beacon(DG_EXIT_POS, "Exit to Overworld", Color(0.25, 0.95, 0.45))

	# Pak Pandir standing beside the Chapter 10 Sealed Infinite Door (Bottom-Right Chamber!)
	_spawn_npc("pak_pandir", "Pak Pandir (Infinite Gate)", Vector2(1505, 815))
	_spawn_beacon(DG_INFINITE_DOOR_POS, "Ch.10 Sealed Infinite Door" if chapter < 10 else "Enter Infinite Dungeon!", Color(0.75, 0.3, 1.0))

	# 3 Training Wing Chamber Beacons + Dungeon Drop Chests
	_spawn_beacon(DG_BURAGAS_POS, "Stage 1: Buragas Wing", Color(1.0, 0.65, 0.25))
	_spawn_beacon(DG_PONTIANAK_POS, "Stage 2: Pontianak Wing", Color(0.55, 0.85, 1.0))
	_spawn_beacon(DG_BUNIAN_POS, "Stage 3: Orang Bunian Wing", Color(0.25, 1.0, 0.85))

	_spawn_drop_chest(Vector2(640, 390), 101)
	_spawn_drop_chest(Vector2(1520, 400), 102)
	_spawn_drop_chest(Vector2(340, 880), 103)

	# Populate Chamber Guardians inside their exact rooms!
	if int(dungeon_clears["buragas"]) < 2:
		_spawn_enemy("buragas", "Dungeon Buragas", Vector2(540, 270), 95.0, 11.0, 108.0, false, true, "dg_buragas")
		_spawn_enemy("buragas", "Dungeon Buragas", Vector2(440, 370), 95.0, 11.0, 108.0, false, true, "dg_buragas")
	if int(dungeon_clears["pontianak"]) < 2:
		_spawn_enemy("pontianak", "Dungeon Pontianak", Vector2(1460, 290), 120.0, 14.0, 128.0, false, true, "dg_pontianak")
		_spawn_enemy("pontianak", "Dungeon Pontianak", Vector2(1340, 360), 120.0, 14.0, 128.0, false, true, "dg_pontianak")
	if int(dungeon_clears["bunian"]) < 2:
		_spawn_enemy("bunian", "Orang Bunian", Vector2(465, 790), 110.0, 13.0, 132.0, false, true, "dg_bunian")
		_spawn_enemy("bunian", "Orang Bunian", Vector2(560, 860), 110.0, 13.0, 132.0, false, true, "dg_bunian")

	_show_region_banner("Batu Belah Batu Bertangkup Dungeon", 3)
	_sync_phones()

func _spawn_npc(sprite_key: String, title: String, pos: Vector2) -> void:
	var n := Node2D.new()
	n.position = pos
	var sh := Polygon2D.new()
	var pts := PackedVector2Array()
	for i in range(12):
		var a := float(i) / 12.0 * TAU
		pts.append(Vector2(cos(a) * 19.0, sin(a) * 8.0 + 3.0))
	sh.polygon = pts
	sh.color = Color(0.05, 0.07, 0.12, 0.4)
	n.add_child(sh)

	var sp := Sprite2D.new()
	sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	sp.hframes = 4
	sp.vframes = 1
	sp.frame = 0
	sp.scale = Vector2(1.22, 1.22)
	sp.position = Vector2(0, -34)
	var sp_path := "res://assets/sprites/%s.png" % sprite_key
	if ResourceLoader.exists(sp_path):
		sp.texture = load(sp_path)
	n.add_child(sp)

	var lbl := Label.new()
	lbl.text = title
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.position = Vector2(-105, -84)
	lbl.size = Vector2(210, 20)
	lbl.add_theme_font_size_override("font_size", 12)
	lbl.add_theme_color_override("font_color", Color(1.0, 0.96, 0.78))
	lbl.add_theme_color_override("font_outline_color", Color(0.08, 0.05, 0.04))
	lbl.add_theme_constant_override("outline_size", 4)
	n.add_child(lbl)

	ysort_world.add_child(n)
	npc_nodes.append(n)

func _spawn_beacon(pos: Vector2, caption: String, col: Color) -> void:
	var n := Node2D.new()
	n.position = pos
	var ring := Line2D.new()
	ring.width = 4.0
	ring.default_color = col
	var pts := PackedVector2Array()
	for i in range(25):
		var a := float(i) / 24.0 * TAU
		pts.append(Vector2(cos(a) * 34.0, sin(a) * 18.0))
	ring.points = pts
	n.add_child(ring)

	var lbl := Label.new()
	lbl.text = caption
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.position = Vector2(-90, 18)
	lbl.size = Vector2(180, 18)
	lbl.add_theme_font_size_override("font_size", 11)
	lbl.add_theme_color_override("font_color", col.lightened(0.45))
	lbl.add_theme_color_override("font_outline_color", Color(0.05, 0.05, 0.08))
	lbl.add_theme_constant_override("outline_size", 3)
	n.add_child(lbl)

	fx_layer.add_child(n)
	beacon_nodes.append(n)

# ─── Physical Openable Drop Chests & Ground Pickups (Coins / EXP / Gems) ─
func _spawn_drop_chest(pos: Vector2, cid: int) -> void:
	var node := Node2D.new()
	node.position = pos
	var sp := Sprite2D.new()
	sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	sp.scale = Vector2(0.82, 0.82)
	sp.position = Vector2(0, -16)
	if ResourceLoader.exists("res://assets/items/drop_chest.png"):
		sp.texture = load("res://assets/items/drop_chest.png")
	node.add_child(sp)
	ysort_world.add_child(node)
	world_chests.append({"id": cid, "node": node, "pos": pos, "opened": false})

func _open_chest(c: Dictionary, opener: HeroUnit) -> void:
	if bool(c["opened"]):
		return
	c["opened"] = true
	var pos: Vector2 = c["pos"]
	(c["node"] as Node2D).queue_free()
	_spawn_world_drop("coin", pos, 45)
	_spawn_world_drop("coin", pos + Vector2(20, -10), 40)
	_spawn_world_drop("gem", pos + Vector2(-18, 12), 1)
	_spawn_world_drop("exp", pos + Vector2(12, 18), 35)
	opener.items["enchanted_fruit"] = int(opener.items.get("enchanted_fruit", 0)) + 1
	opener.score += 65
	_spawn_floating_text(pos + Vector2(0, -36), "Chest Opened! +1 Fruit & Loot!", Color(1.0, 0.9, 0.3))
	_show_toast("%s opened a Drop Chest!" % opener.player_name)

func _spawn_world_drop(kind: String, origin: Vector2, val: int) -> void:
	var sp := Sprite2D.new()
	sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	sp.scale = Vector2(0.54, 0.54)
	var ipath := "res://assets/items/drop_%s.png" % kind
	if ResourceLoader.exists(ipath):
		sp.texture = load(ipath)
	sp.position = origin
	fx_layer.add_child(sp)
	var ang := randf() * TAU
	var vel := Vector2(cos(ang), sin(ang)) * randf_range(55.0, 125.0)
	world_drops.append({
		"node": sp, "kind": kind, "val": val,
		"pos": origin, "vel": vel, "age": 0.0
	})

func _spawn_floating_text(pos: Vector2, text: String, col: Color) -> void:
	var lbl := Label.new()
	lbl.text = text
	lbl.position = pos - Vector2(60, 10)
	lbl.size = Vector2(140, 20)
	lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl.add_theme_font_size_override("font_size", 13)
	lbl.add_theme_color_override("font_color", col)
	lbl.add_theme_color_override("font_outline_color", Color(0.08, 0.05, 0.05))
	lbl.add_theme_constant_override("outline_size", 4)
	fx_layer.add_child(lbl)
	floating_texts.append({"node": lbl, "life": 1.15})

# ─── BilikSantai WebBridge Init & Input Routing ─────────────────────────
func _on_host_message(msg: Dictionary) -> void:
	var mtype := str(msg.get("type", ""))
	if mtype == "init":
		var players: Array = msg.get("players", [])
		_init_room(players)
	elif mtype == "input":
		_handle_player_input(str(msg.get("playerId", "")), msg.get("input", {}))
	elif mtype == "host-finish":
		_finish_game("Host ended expedition on Chapter %d!" % chapter)

func _init_room(players: Array) -> void:
	for h in heroes:
		h.queue_free()
	heroes.clear()
	spectator_ids.clear()
	selected_heroes_map.clear()

	var roles := ["p1", "p2", "p3"]
	var defaults := ["hang_tuah", "ledang", "hang_lekir"]
	for i in range(players.size()):
		var p: Dictionary = players[i]
		var pid := str(p.get("id", "p_%d" % i))
		var pname := str(p.get("name", "Player %d" % (i + 1)))
		var is_bot := bool(p.get("isBot", false))
		if i < 3:
			var hu := HeroUnit.new()
			hu.setup(pid, pname, roles[i], defaults[i], is_bot)
			hu.position = HUB_SPAWN_POS + Vector2((i - 1) * 58.0, 24.0)
			ysort_world.add_child(hu)
			heroes.append(hu)
			if is_bot:
				selected_heroes_map[pid] = defaults[i]
		else:
			spectator_ids.append(pid)

	chapter = 1
	sub_stage = 0
	quest_accepted = false
	ui_mode = "hero-select"
	objective_text = "Chapter 1: Select your Hero on your phone (P1 Swordsman compulsory)!"
	_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Welcome to Masa Kembara! Choose your Malaysian hero on your phone to begin your open-world journey.")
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
			_show_toast("%s chose %s (%s)!" % [hero.player_name, hero.hero_name, hero.weapon_name])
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
		_complete_companion_hire(str(inp.get("heroId", "hang_jebat")))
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
				hero.set_weapon_level(hero.weapon_level + 1)
				hero.score += 120
				_spawn_floating_text(hero.position + Vector2(0, -64), "FORGED: %s!" % hero.weapon_name, Color(1.0, 0.85, 0.25))
				_show_toast("Awang Sulung forged %s (Lv.%d)!" % [hero.weapon_name, hero.weapon_level])
				_sync_phones()
		return

	if act == "enter-dungeon" and ui_mode == "dungeon-select":
		var wing := str(inp.get("wing", "buragas"))
		var diff := str(inp.get("difficulty", "easy"))
		if int(dungeon_clears.get(wing, 0)) < 2:
			_start_ch3_wing_wave(wing, diff)
		return

	if act == "accept-quest":
		_accept_chapter_quest()
		return

	if act == "quiz-answer" and ui_mode == "quiz":
		_handle_quiz_answer(int(inp.get("choiceIndex", -1)))
		return

	if act == "use-item":
		_use_consumable(hero, str(inp.get("itemId", "")))
		return

	if act == "fast-travel" and ui_mode == "explore" and _can_fast_travel():
		_enter_overworld(HUB_SPAWN_POS)
		_show_toast("Fast-traveled back to Kampung Town Hub!")
		_sync_phones()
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

func _can_fast_travel() -> bool:
	for e in enemies:
		if e.is_boss:
			return false
	return current_region_id != "kampung_hub" or world_zone != "overworld"

func _check_hero_selection_complete() -> void:
	for h in heroes:
		if not h.is_npc and not selected_heroes_map.has(h.player_id):
			return
	ui_mode = "explore"
	sub_stage = 1
	objective_text = "Ch.1 Training: Defeat the 3 Training Buragas in Kampung Town Square!"
	_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Splendid choices! Test your starter weapons on these 3 Training Buragas right here in Kampung Square!")
	for i in range(3):
		_spawn_enemy("buragas", "Training Buragas", HUB_SPAWN_POS + Vector2(-110.0 + i * 110.0, 125.0), 52.0, 6.0, 90.0, false, false, "ch1_training")

func _complete_companion_hire(pick_id: String) -> void:
	if heroes.size() == 1:
		var m := HeroUnit.new()
		m.setup("npc_mayang", "Mayang Selida", "npc", "mayang_selida", true)
		m.position = HUB_SPAWN_POS + Vector2(-60, 20)
		ysort_world.add_child(m)
		heroes.append(m)
	if heroes.size() < 3:
		var chosen := "hang_jebat" if pick_id == "hang_jebat" else "hang_nadim"
		var c := HeroUnit.new()
		c.setup("npc_" + chosen, GameData.HEROES[chosen]["name"], "npc", chosen, true)
		c.position = HUB_SPAWN_POS + Vector2(60, 20)
		ysort_world.add_child(c)
		heroes.append(c)
	ch2_visited["guild"] = true
	ui_mode = "explore"
	_hide_dialogue()
	_show_toast("Full party of 3 assembled at the Guild Hall!")
	_check_ch2_completion()
	_sync_phones()

func _check_ch2_completion() -> void:
	if chapter != 2:
		return
	if ch2_visited["guild"] and ch2_visited["merchant"] and ch2_visited["blacksmith"] and heroes.size() >= 3:
		chapter = 3
		objective_text = "Ch.3: Walk east to Batu Belah Cavern (Purple Cave) & train inside!"
		_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Excellent! Follow the golden marker east to the Batu Belah Cavern to unlock Skills 2 & 3 and gather Upgrade Gems!")

func _try_interact(hero: HeroUnit) -> void:
	# First check any nearby unopened Drop Chest!
	for c in world_chests:
		if not bool(c["opened"]) and hero.position.distance_to(c["pos"]) < 95.0:
			_open_chest(c, hero)
			_sync_phones()
			return

	var pos := hero.position
	if world_zone == "overworld":
		if pos.distance_to(HUB_GUILD_POS) < 115.0:
			if chapter == 2:
				ch2_visited["guild"] = true
				ui_mode = "guild"
				_show_dialogue("Che Siti Wan Kembang", "che_siti", "Welcome to the Guild Hall! Recruit your NPC companions so your party has 3 heroes!")
			elif chapter in [3, 4] and _total_dungeon_clears() >= 1:
				chapter = 4
				ui_mode = "guild"
				_show_dialogue("Che Siti Wan Kembang", "che_siti", "Si Tanggang raided Cursed Harbour to the northeast! Accept the quest and march east to defeat him!")
			elif chapter == 7:
				ui_mode = "guild"
				_show_dialogue("Che Siti Wan Kembang", "che_siti", "Pak Pandir is trapped inside the Stone Maze south of Sawah Padi! Accept and find him in Puzzle Glade!")
			else:
				for h in heroes:
					h.hp = h.max_hp
					h.mp = h.max_mp
				_show_toast("Guild Hall restored full Party HP & MP!")
			_sync_phones()
		elif pos.distance_to(HUB_MERCHANT_POS) < 115.0:
			if chapter == 2:
				ch2_visited["merchant"] = true
			ui_mode = "merchant"
			if chapter == 5:
				_show_dialogue("Puteri Saadong", "puteri_saadong", "Nenek Kebayan's curse spreads from Misty Bamboo Woods in the center! Stock up or accept the Ch.5 Quest!")
			else:
				_show_dialogue("Puteri Saadong", "puteri_saadong", "Welcome! Stock up on Enchanted Fruit, Geliga, Elves Mushrooms, and Dragon Hearts before roaming the realm!")
			_sync_phones()
		elif pos.distance_to(HUB_BLACKSMITH_POS) < 115.0:
			if chapter == 2:
				ch2_visited["blacksmith"] = true
			ui_mode = "blacksmith"
			_show_dialogue("Awang Sulung", "awang_sulung", "Bring me Upgrade Gems & Gold! I can forge your starter weapon all the way from Lv.1 to Lv.5!")
			_sync_phones()
		elif pos.distance_to(HUB_SULTAN_POS) < 110.0:
			if chapter == 6:
				ui_mode = "guild"
				_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "False King Raja Bersiong occupies the volcanic Old Castle to the east! Accept to reclaim my throne!")
			else:
				_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Explore the open world freely, hero! Check the golden marker on your top-right mini-map for your active quest.")
				ui_mode = "dialogue"
			_sync_phones()
		elif pos.distance_to(OW_BATU_BELAH_POS) < 120.0:
			_enter_batu_belah_dungeon()
		elif pos.distance_to(OW_PUZZLE_GLADE_POS) < 125.0:
			if chapter == 7:
				quiz_index = 0
				ui_mode = "quiz"
				_show_dialogue("Pak Pandir", "pak_pandir", "Aha! Answer my 3 Malaysian folklore riddles to earn safe passage to Tasik Chini!")
				_sync_phones()
			else:
				_show_dialogue("Pak Pandir", "pak_pandir", "Hehe, enjoying my stone maze? Return here in Chapter 7 for my famous 3-stage Quiz Challenge!")
				ui_mode = "dialogue"
				_sync_phones()
	else:
		# Inside Batu Belah 4-Chamber Dungeon
		if pos.distance_to(DG_EXIT_POS) < 120.0:
			_enter_overworld(OW_BATU_BELAH_POS + Vector2(0, 75))
			_show_toast("Returned to the Malaysian Open World!")
			_sync_phones()
		elif pos.distance_to(DG_INFINITE_DOOR_POS) < 140.0:
			if chapter >= 10:
				_start_infinite_floor_wave()
			else:
				_show_dialogue("Pak Pandir", "pak_pandir", "This Sealed Infinite Door unlocks in Chapter 10 after conquering Berserk Ragnarok Jungle! Train in the 3 chambers first.")
				ui_mode = "dialogue"
				_sync_phones()
		elif pos.distance_to(DG_BURAGAS_POS) < 120.0 or pos.distance_to(DG_PONTIANAK_POS) < 120.0 or pos.distance_to(DG_BUNIAN_POS) < 120.0:
			ui_mode = "dungeon-select"
			_show_dialogue("Batu Belah Altar", "sultan_mahmud", "Pick a Training Wing & Difficulty (max 2 clears per wing) to earn Upgrade Gems and unlock Skills 2 & 3!")
			_sync_phones()

func _total_dungeon_clears() -> int:
	return int(dungeon_clears["buragas"]) + int(dungeon_clears["pontianak"]) + int(dungeon_clears["bunian"])

# ─── Chapter Quest Progression & Open-World Boss Encounters ─────────────
func _accept_chapter_quest() -> void:
	ui_mode = "explore"
	_hide_dialogue()
	quest_accepted = true
	if chapter == 4:
		objective_text = "Ch.4: March NE to Cursed Harbour & defeat Si Tanggang!"
		_show_toast("Quest Accepted! Follow the golden marker NE to Cursed Harbour!")
	elif chapter == 5:
		objective_text = "Ch.5: March Center to Misty Bamboo Woods & defeat Nenek Kebayan!"
		_show_toast("Quest Accepted! Head to Misty Bamboo Woods in the center!")
	elif chapter == 6:
		objective_text = "Ch.6: March East to volcanic Old Castle & defeat Raja Bersiong!"
		_show_toast("Quest Accepted! Head East to Istana Bersiong!")
	elif chapter == 7:
		objective_text = "Ch.7: Walk SW past Sawah Padi to Pak Pandir's Puzzle Glade!"
		_show_toast("Quest Accepted! Find Pak Pandir in the SW Stone Maze!")
	_sync_phones()

func _start_ch3_wing_wave(wing: String, diff: String) -> void:
	current_dungeon_wing = wing
	current_dungeon_diff = diff
	ui_mode = "explore"
	_hide_dialogue()
	var hp_m := 1.0 if diff == "easy" else (1.4 if diff == "medium" else 1.85)
	var dmg_m := 1.0 if diff == "easy" else (1.3 if diff == "medium" else 1.6)
	var center := DG_BURAGAS_POS if wing == "buragas" else (DG_PONTIANAK_POS if wing == "pontianak" else DG_BUNIAN_POS)
	for i in range(heroes.size()):
		heroes[i].position = center + Vector2(-90.0 + i * 45.0, 55.0)
	for i in range(3):
		var label_t := "Buragas" if wing == "buragas" else ("Pontianak" if wing == "pontianak" else "Orang Bunian")
		_spawn_enemy(wing, label_t, center + Vector2(-70.0 + i * 70.0, -45.0), 85.0 * hp_m, 11.0 * dmg_m, 115.0, false, false, "ch3_wing")
	objective_text = "Ch.3 Dungeon: Clear the %s Wing (%s)!" % [wing.capitalize(), diff.capitalize()]
	_sync_phones()

func _trigger_openworld_chapter_encounter(reg_id: String) -> void:
	# Auto-trigger active chapter boss battles when heroes walk into the landmark!
	if _has_story_enemies():
		return
	if chapter == 4 and reg_id == "cursed_harbour":
		sub_stage = 1
		objective_text = "Ch.4 (1/2): Defeat Si Tanggang's Harbour Pirates!"
		_show_toast("Cursed Harbour Ambush! Si Tanggang's Pirates attack!")
		for i in range(3):
			_spawn_enemy("pirate", "Ranked Pirate", OW_HARBOUR_POS + Vector2(-90.0 + i * 90.0, -30.0), 125.0, 14.0, 122.0, false, false, "story")
	elif chapter == 5 and reg_id == "misty_woods":
		sub_stage = 1
		objective_text = "Ch.5 (1/2): Clear the Penanggal & Orang Minyak in Misty Woods!"
		_show_toast("Misty Woods Ambush! Spirits emerge from the bamboo!")
		_spawn_enemy("penanggal", "Penanggal", OW_MISTY_WOODS_POS + Vector2(-90, -20), 135.0, 15.0, 134.0, false, false, "story")
		_spawn_enemy("orang_minyak", "Orang Minyak", OW_MISTY_WOODS_POS + Vector2(90, -20), 155.0, 16.0, 140.0, false, false, "story")
	elif chapter == 6 and reg_id == "istana_bersiong":
		sub_stage = 1
		objective_text = "Ch.6 (1/2): Breach Istana Bersiong — Defeat Possessed Guards & Vampires!"
		_show_toast("Istana Bersiong Siege! Defeat the Dark Guards!")
		_spawn_enemy("guard", "Possessed Guard", OW_ISTANA_POS + Vector2(-80, 20), 170.0, 18.0, 122.0, false, false, "story")
		_spawn_enemy("vampire", "Castle Vampire", OW_ISTANA_POS + Vector2(80, 20), 185.0, 19.0, 138.0, false, false, "story")
	elif chapter == 8 and reg_id == "tasik_chini":
		sub_stage = 1
		objective_text = "Ch.8 BOSS: Survive Naga Tasik Chini for 120s, then Swordsman finishes it!"
		_show_dialogue("Naga Tasik Chini", "sultan_mahmud", "The Ancient Dragon rises from the Lotus Lake! Survive its wrath until it tires, then strike with your Keris!")
		var naga := _spawn_enemy("naga", "Naga Tasik Chini", OW_TASIK_CHINI_POS, 540.0, 24.0, 118.0, true, false, "story")
		naga.naga_mode = true
		naga.naga_sustain_left = 120.0
	elif chapter == 9 and reg_id == "ragnarok_jungle":
		sub_stage = 1
		objective_text = "Ch.9 RAGNAROK: Slay all 3 Apex Beasts (each targets a class role)!"
		_show_toast("BERSERK RAGNAROK! Match your class against the 3 Apex Beasts!")
		var b1 := _spawn_enemy("sang_kelembai", "Sang Kelembai (Swordsman)", OW_RAGNAROK_POS + Vector2(-110, -40), 340.0, 22.0, 118.0, true, false, "story")
		b1.target_role_lock = "swordsman"
		var b2 := _spawn_enemy("pak_belang", "Pak Belang (Mage)", OW_RAGNAROK_POS + Vector2(110, -40), 310.0, 23.0, 146.0, true, false, "story")
		b2.target_role_lock = "mage"
		var b3 := _spawn_enemy("bujang_senang", "Bujang Senang (Tank/Supp)", OW_RAGNAROK_POS + Vector2(0, 75), 370.0, 21.0, 126.0, true, false, "story")
		b3.target_role_lock = "tank"

func _start_infinite_floor_wave() -> void:
	infinite_floor = maxi(1, infinite_floor)
	ui_mode = "explore"
	_hide_dialogue()
	var scale := 1.0 + float(infinite_floor - 1) * 0.25
	var kinds := ["buragas", "pontianak", "bunian", "pirate", "vampire", "orang_minyak", "pak_belang"]
	objective_text = "Ch.10 INFINITE DUNGEON — Floor %d (Clear all foes!)" % infinite_floor
	for i in range(3):
		var k: String = kinds[(infinite_floor + i) % kinds.size()]
		_spawn_enemy(k, "Floor %d %s" % [infinite_floor, k.capitalize()], Vector2(1380.0 + i * 110.0, 790.0), 155.0 * scale, 18.0 * scale, 128.0, i == 1, false, "infinite")
	_show_toast("Infinite Dungeon Floor %d Begins!" % infinite_floor)
	_sync_phones()

func _handle_quiz_answer(choice_idx: int) -> void:
	if quiz_index >= GameData.PAK_PANDIR_QUIZZES.size():
		return
	var q: Dictionary = GameData.PAK_PANDIR_QUIZZES[quiz_index]
	if choice_idx == int(q["answer"]):
		quiz_index += 1
		for h in heroes:
			h.score += 120
		_spawn_world_drop("gem", OW_PUZZLE_GLADE_POS + Vector2(30, 20), 1)
		_show_toast("Correct! Pak Pandir cheers! (%d/3)" % quiz_index)
		if quiz_index >= GameData.PAK_PANDIR_QUIZZES.size():
			ui_mode = "explore"
			_hide_dialogue()
			chapter = 8
			objective_text = "Ch.8: Walk east to Tasik Chini Lotus Lake to face Naga Tasik Chini!"
			_show_dialogue("Pak Pandir", "pak_pandir", "Brilliant minds! March east to the Lotus Lake of Tasik Chini — Naga Tasik Chini awaits!")
	else:
		for h in heroes:
			h.take_damage(18.0)
		_show_toast("Wrong answer! Trap deals 18 dmg — try again!")
	_sync_phones()

func _has_story_enemies() -> bool:
	for e in enemies:
		if not e.is_roaming:
			return true
	return false

func _spawn_enemy(kind: String, title: String, pos: Vector2, max_h: float, dmg: float, spd: float, boss_flag: bool, roaming: bool = false, reg: String = "") -> EnemyUnit:
	var e := EnemyUnit.new()
	enemy_seq += 1
	e.setup("e_%d" % enemy_seq, kind, title, max_h, dmg, spd, boss_flag)
	e.is_roaming = roaming
	e.region_id = reg
	e.position = pos
	ysort_world.add_child(e)
	enemies.append(e)
	return e

# ─── Hero Combat Actions ────────────────────────────────────────────────
func _perform_hero_attack(hero: HeroUnit) -> void:
	if hero.dead_permanently or hero.respawn_timer > 0.0 or hero.atk_cd > 0.0:
		return
	hero.atk_cd = 0.34
	var dmg := hero.get_effective_atk()
	hero.trigger_slash_visual(Color(1.0, 0.90, 0.35), false)

	# Allow slashing nearby Drop Chests open!
	for c in world_chests:
		if not bool(c["opened"]) and hero.position.distance_to(c["pos"]) < 85.0:
			_open_chest(c, hero)

	if hero.role == "mage" or hero.role == "support":
		var dir := _aim_dir_for_hero(hero)
		var col := Color(0.75, 0.45, 1.0) if hero.role == "mage" else Color(0.35, 1.0, 0.65)
		_spawn_projectile(hero, dir, 490.0, dmg, col, 15.0)
		return

	for i in range(enemies.size() - 1, -1, -1):
		var e := enemies[i]
		if e.position.distance_to(hero.position) <= (125.0 if e.is_boss else 95.0):
			_apply_hit_to_enemy(e, dmg, hero, (e.position - hero.position).normalized() * 26.0)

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

	var mult := 1.8 if slot == 2 else 2.75
	var dmg := hero.get_effective_atk() * mult
	hero.trigger_slash_visual(Color(1.0, 0.55, 0.18), true)

	if hero.role == "support":
		var heal_val := (50.0 if slot == 2 else 95.0) * (1.0 + float(hero.weapon_level - 1) * 0.2)
		for ally in heroes:
			ally.heal_amount(heal_val)
			if slot == 3:
				ally.shield_timer = 5.5
		_spawn_floating_text(hero.position + Vector2(0, -56), "+%d Team Heal!" % int(heal_val), Color(0.35, 1.0, 0.55))
	elif hero.role == "tank":
		for ally in heroes:
			ally.shield_timer = 4.5 if slot == 2 else 7.5
		for i in range(enemies.size() - 1, -1, -1):
			var e := enemies[i]
			if e.position.distance_to(hero.position) <= 185.0:
				e.stun_timer = 1.7
				_apply_hit_to_enemy(e, dmg * 0.85, hero, (e.position - hero.position).normalized() * 52.0)
	elif hero.role == "mage":
		var base_dir := _aim_dir_for_hero(hero)
		var fan := 3 if slot == 2 else 5
		for k in range(fan):
			var spread := (float(k) - float(fan - 1) * 0.5) * 0.24
			_spawn_projectile(hero, base_dir.rotated(spread), 520.0, dmg * 0.72, Color(0.35, 0.88, 1.0), 18.0)
	else:
		for i in range(enemies.size() - 1, -1, -1):
			var e := enemies[i]
			if e.position.distance_to(hero.position) <= 195.0:
				_apply_hit_to_enemy(e, dmg, hero, (e.position - hero.position).normalized() * 48.0)

func _perform_hero_dodge(hero: HeroUnit) -> void:
	if hero.dead_permanently or hero.respawn_timer > 0.0 or hero.dodge_cd > 0.0:
		return
	hero.dodge_cd = 1.35
	hero.dodge_timer = 0.22
	var d := hero.input_vec.normalized() if hero.input_vec.length() > 0.1 else hero.facing_vec
	hero.dodge_vel = d * 590.0

func _use_consumable(hero: HeroUnit, iid: String) -> void:
	var count := int(hero.items.get(iid, 0))
	if count <= 0:
		return
	hero.items[iid] = count - 1
	if iid == "enchanted_fruit":
		hero.heal_amount(70.0)
		_spawn_floating_text(hero.position + Vector2(0, -52), "+70 HP!", Color(0.35, 1.0, 0.45))
	elif iid == "geliga":
		hero.skill2_cd = 0.0
		hero.skill3_cd = 0.0
		hero.mp = hero.max_mp
		_spawn_floating_text(hero.position + Vector2(0, -52), "Cooldowns Reset!", Color(0.35, 0.9, 1.0))
	elif iid == "elves_mushroom":
		for ally in heroes:
			ally.shield_timer = 6.0
			ally.heal_amount(35.0)
		_spawn_floating_text(hero.position + Vector2(0, -52), "Party Shield!", Color(0.75, 1.0, 0.45))
	_sync_phones()

func _aim_dir_for_hero(hero: HeroUnit) -> Vector2:
	var best_e: EnemyUnit = null
	var best_d := 540.0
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
	node.position = hero.position - Vector2(rad * 0.5, rad * 0.5 + 22.0)
	fx_layer.add_child(node)
	projectiles.append({
		"node": node, "hero": hero, "enemy": false, "pos": hero.position,
		"vel": dir * spd, "dmg": dmg, "rad": rad, "life": 1.35
	})

func _spawn_enemy_bolt(e: EnemyUnit, dir: Vector2, spd: float, dmg: float, col: Color) -> void:
	var node := ColorRect.new()
	node.color = col
	node.size = Vector2(14, 14)
	node.position = e.position - Vector2(7, 22)
	fx_layer.add_child(node)
	projectiles.append({
		"node": node, "hero": null, "enemy": true, "pos": e.position,
		"vel": dir * spd, "dmg": dmg, "rad": 14.0, "life": 2.1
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
		_spawn_floating_text(e.position + Vector2(0, -48), "-%d" % int(res["dealt"]), Color(1.0, 0.92, 0.35))
	if bool(res["killed"]):
		var epos := e.position
		var was_boss := e.is_boss
		var was_roaming := e.is_roaming
		var reg := e.region_id
		hero.score += 190 if was_boss else 45

		# Eject Physical World Drops (Gold Coins, EXP Orbs, Upgrade Gems)!
		_spawn_world_drop("coin", epos, 95 if was_boss else 30)
		_spawn_world_drop("exp", epos, 75 if was_boss else 28)
		if was_boss or world_zone == "batu_belah":
			_spawn_world_drop("gem", epos, 2 if was_boss else 1)

		enemies.erase(e)
		e.queue_free()

		# Unlock Skills 2 & 3 when clearing any Batu Belah Dungeon chamber room!
		if world_zone == "batu_belah" and reg in ["dg_buragas", "dg_pontianak", "dg_bunian"]:
			var left_in_room := 0
			for rem in enemies:
				if rem.region_id == reg:
					left_in_room += 1
			if left_in_room == 0:
				var wkey := reg.replace("dg_", "")
				dungeon_clears[wkey] = mini(2, int(dungeon_clears[wkey]) + 1)
				for h in heroes:
					h.skills_unlocked = true
					h.gems += 1
				_show_toast("%s Room Cleared! Skills 2 & 3 UNLOCKED + Upgrade Gem!" % wkey.capitalize())
				if chapter == 3:
					chapter = 4
					objective_text = "Ch.4: Forge Lv.2+ weapons at Kampung Blacksmith, then march NE to Cursed Harbour!"
				_sync_phones()
		elif not was_roaming and not _has_story_enemies():
			_on_story_stage_cleared()

func _on_story_stage_cleared() -> void:
	if chapter == 1:
		chapter = 2
		sub_stage = 0
		_hide_dialogue()
		objective_text = "Ch.2: Visit Guild Hall, Merchant & Blacksmith in Kampung Town Hub!"
		_show_dialogue("Sultan Mahmud Shah", "sultan_mahmud", "Well fought! Collect the Gold & EXP orbs, then visit the Guild Hall (recruit companions), Merchant, and Blacksmith!")
	elif chapter == 3:
		dungeon_clears[current_dungeon_wing] = mini(2, int(dungeon_clears[current_dungeon_wing]) + 1)
		for h in heroes:
			h.skills_unlocked = true
			h.gems += 2
		chapter = 4
		objective_text = "Ch.4: Forge weapons at Awang Sulung, then visit Guild or march NE to Cursed Harbour!"
		_show_toast("Batu Belah Wing Cleared! Skills 2 & 3 Unlocked +2 Gems!")
	elif chapter == 4:
		if sub_stage == 1:
			sub_stage = 2
			objective_text = "Ch.4 BOSS: Defeat Boss Si Tanggang on Cursed Harbour!"
			_spawn_enemy("si_tanggang", "Boss Si Tanggang", OW_HARBOUR_POS + Vector2(60, -25), 350.0, 20.0, 122.0, true, false, "story")
		else:
			for h in heroes:
				if h.role == "swordsman":
					h.bonus_crit = true
			chapter = 5
			objective_text = "Ch.5: March to Misty Bamboo Woods (Center) to face Nenek Kebayan!"
			_show_toast("Si Tanggang Defeated! Swordsman unlocked CRITICAL SLASH! Onward to Misty Woods!")
	elif chapter == 5:
		if sub_stage == 1:
			sub_stage = 2
			objective_text = "Ch.5 BOSS: Defeat Boss Nenek Kebayan in Misty Woods!"
			_spawn_enemy("nenek_kebayan", "Boss Nenek Kebayan", OW_MISTY_WOODS_POS, 400.0, 21.0, 118.0, true, false, "story")
		else:
			for h in heroes:
				if h.role == "tank" or h.role == "support":
					h.bonus_heal_cd = true
			chapter = 6
			objective_text = "Ch.6: March East to volcanic Old Castle (Istana Bersiong)!"
			_show_toast("Nenek Kebayan Cleansed! Tank/Support gained RAPID HEAL! Head East to Old Castle!")
	elif chapter == 6:
		if sub_stage == 1:
			sub_stage = 2
			objective_text = "Ch.6 BOSS: Defeat False King Raja Bersiong!"
			_spawn_enemy("raja_bersiong", "Boss Raja Bersiong", OW_ISTANA_POS, 470.0, 23.0, 128.0, true, false, "story")
		else:
			for h in heroes:
				if h.role == "mage":
					h.bonus_mage_dmg = true
			chapter = 7
			objective_text = "Ch.7: Walk SW to Pak Pandir's Puzzle Glade & solve his 3 riddles!"
			_show_toast("Raja Bersiong Defeated! Mage gained SPELL BOOST! Find Pak Pandir in SW Stone Maze!")
	elif chapter == 8:
		for h in heroes:
			h.bonus_regen = true
			h.hp = h.max_hp
			h.score += 350
		chapter = 9
		objective_text = "Ch.9: March SE into Berserk Ragnarok Jungle to face the Apex Beasts!"
		_show_toast("NAGA TASIK CHINI SLAIN! Party HP Regen unlocked! Head SE to Ragnarok Jungle!")
	elif chapter == 9:
		for h in heroes:
			h.score += 450
		chapter = 10
		objective_text = "Ch.10: Enter Batu Belah Cavern → Bottom-Right Sealed Infinite Door!"
		_show_toast("RAGNAROK CONQUERED! The Sealed Infinite Door inside Batu Belah is now UNLOCKED!")
	elif chapter == 10:
		infinite_floor += 1
		for h in heroes:
			h.score += 180
			h.heal_amount(40.0)
		_start_infinite_floor_wave()
	_sync_phones()

# ─── Main 60 FPS Open World Loop ────────────────────────────────────────
func _physics_process(delta: float) -> void:
	if game_finished:
		return
	pulse_t += delta
	if toast_timer > 0.0:
		toast_timer -= delta
		if toast_timer <= 0.0:
			toast_lbl.text = ""
	if region_banner_timer > 0.0:
		region_banner_timer -= delta
		if region_banner_timer <= 0.0:
			region_banner_panel.visible = false

	var bounds := _active_bounds()

	# Move heroes + NPC Companion AI + Gentle Co-op Party Leash
	var lead_human: HeroUnit = null
	for h in heroes:
		if not h.is_npc and not h.dead_permanently:
			lead_human = h
			break
	for h in heroes:
		if h.is_npc and not h.dead_permanently and h.respawn_timer <= 0.0:
			_tick_npc_companion(h)
		h.tick_unit(delta, bounds)
		if not h.is_npc and lead_human != null and h != lead_human:
			var sep := h.position - lead_human.position
			if sep.length() > 900.0:
				h.position = lead_human.position + sep.normalized() * 900.0

	# Smooth Stardew Party Camera2D Tracking + Dynamic Zoom
	_update_party_camera(delta)
	if world_zone == "overworld":
		_detect_current_region(false)

	# Check all party lives exhausted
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
		e.tick_enemy(delta, target, bounds)
		if target != null:
			var dist := e.position.distance_to(target.position)
			if dist < (80.0 if e.is_boss else 48.0) and e.atk_cd <= 0.0:
				e.atk_cd = 1.15
				target.take_damage(e.atk_dmg)
			if e.is_boss and dist < 520.0 and e.special_cd <= 0.0:
				e.special_cd = 2.6
				_spawn_danger_circle(target.position, 74.0, 1.15, e.atk_dmg * 1.45)
				var shots := 6 if e.naga_mode else 4
				for k in range(shots):
					var a := float(k) / float(shots) * TAU
					_spawn_enemy_bolt(e, Vector2(cos(a), sin(a)), 265.0, e.atk_dmg * 0.85, Color(1.0, 0.35, 0.55))

	# Physical World Drops (Bounce + Walk-Over Collection)
	for i in range(world_drops.size() - 1, -1, -1):
		var dr: Dictionary = world_drops[i]
		dr["age"] = float(dr["age"]) + delta
		var vel: Vector2 = dr["vel"]
		vel = vel.lerp(Vector2.ZERO, clampf(delta * 6.5, 0.0, 1.0))
		dr["vel"] = vel
		var pos: Vector2 = dr["pos"] + vel * delta
		dr["pos"] = pos
		var sp: Sprite2D = dr["node"]
		sp.position = pos + Vector2(0, -absf(sin(float(dr["age"]) * 5.0)) * 5.0)
		var picked := false
		if float(dr["age"]) > 0.22:
			for h in heroes:
				if not h.dead_permanently and h.position.distance_to(pos) < 58.0:
					var dk := str(dr["kind"])
					var dv := int(dr["val"])
					if dk == "coin":
						party_gold += dv
						_spawn_floating_text(pos, "+%d G" % dv, Color(1.0, 0.88, 0.25))
					elif dk == "exp":
						_add_party_exp(dv)
						_spawn_floating_text(pos, "+%d EXP" % dv, Color(0.35, 1.0, 0.55))
					elif dk == "gem":
						for ally in heroes:
							ally.gems += dv
						_spawn_floating_text(pos, "+%d Upgrade Gem!" % dv, Color(0.78, 0.48, 1.0))
					picked = true
					break
		if picked:
			sp.queue_free()
			world_drops.remove_at(i)

	# Floating Combat / Loot Popups
	for i in range(floating_texts.size() - 1, -1, -1):
		var ft: Dictionary = floating_texts[i]
		ft["life"] = float(ft["life"]) - delta
		var lbl: Label = ft["node"]
		lbl.position.y -= delta * 34.0
		lbl.modulate.a = clampf(float(ft["life"]) * 1.4, 0.0, 1.0)
		if float(ft["life"]) <= 0.0:
			lbl.queue_free()
			floating_texts.remove_at(i)

	# Projectiles
	for i in range(projectiles.size() - 1, -1, -1):
		var pr: Dictionary = projectiles[i]
		pr["life"] = float(pr["life"]) - delta
		var pos: Vector2 = pr["pos"] + pr["vel"] * delta
		pr["pos"] = pos
		var node: ColorRect = pr["node"]
		node.position = pos - node.size * 0.5 - Vector2(0, 20)
		var kill := float(pr["life"]) <= 0.0 or not bounds.grow(60.0).has_point(pos)
		if not kill and bool(pr["enemy"]):
			for h in heroes:
				if not h.dead_permanently and h.respawn_timer <= 0.0 and h.position.distance_to(pos) < 28.0:
					h.take_damage(float(pr["dmg"]))
					kill = true
					break
		elif not kill and pr["hero"] != null:
			for j in range(enemies.size() - 1, -1, -1):
				var en := enemies[j]
				if en.position.distance_to(pos) < (46.0 if en.is_boss else 30.0):
					_apply_hit_to_enemy(en, float(pr["dmg"]), pr["hero"], (pr["vel"] as Vector2).normalized() * 14.0)
					kill = true
					break
		if kill:
			node.queue_free()
			projectiles.remove_at(i)

	# Danger Zones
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

	# Update Stardew HUD, Mini-Map & Bottom Hotbar
	objective_lbl.text = "%s\n%s" % [GameData.CHAPTER_TITLES.get(chapter, "Masa Kembara"), objective_text]
	var lead_gems := heroes[0].gems if heroes.size() > 0 else 0
	top_plaque_lbl.text = "LV %d · EXP %d/%d\nGold: %d G · Gems: %d" % [party_level, party_exp, party_level * 100, party_gold, lead_gems]
	_update_minimap_dots()
	_update_hotbar()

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
		boss_bar_fill.size.x = 432.0 * clampf(active_boss.hp / maxf(1.0, active_boss.max_hp), 0.0, 1.0)
	else:
		boss_bar_panel.visible = false

	sync_acc += delta
	if sync_acc >= 0.14:
		sync_acc = 0.0
		_rebuild_party_hud()
		_sync_phones()

func _add_party_exp(amount: int) -> void:
	party_exp += amount
	while party_exp >= party_level * 100:
		party_exp -= party_level * 100
		party_level += 1
		for h in heroes:
			h.base_max_hp += 16.0
			h.base_atk += 2.5
			h._refresh_weapon_stats(true)
		_show_toast("LEVEL UP! Party reached LV %d!" % party_level)

func _update_party_camera(delta: float) -> void:
	var sum := Vector2.ZERO
	var cnt := 0
	var max_dist := 0.0
	for h in heroes:
		if not h.is_npc and not h.dead_permanently:
			sum += h.position
			cnt += 1
	if cnt == 0 and heroes.size() > 0:
		sum = heroes[0].position
		cnt = 1
	if cnt == 0:
		return
	var centroid := sum / float(cnt)
	camera.position = camera.position.lerp(centroid, clampf(delta * 7.5, 0.0, 1.0))
	for h in heroes:
		if not h.is_npc and not h.dead_permanently:
			max_dist = maxf(max_dist, h.position.distance_to(centroid))
	var target_z := clampf(1.04 - maxf(0.0, max_dist - 220.0) / 1400.0, 0.84, 1.04)
	camera.zoom = camera.zoom.lerp(Vector2(target_z, target_z), clampf(delta * 4.0, 0.0, 1.0))

func _detect_current_region(silent: bool) -> void:
	if heroes.size() == 0:
		return
	var pos := heroes[0].position
	for reg in GameData.OVERWORLD_REGIONS:
		var r: Rect2 = reg["rect"]
		if r.has_point(pos):
			var rid := str(reg["id"])
			if rid != current_region_id:
				current_region_id = rid
				current_region_name = str(reg["name"])
				if not silent:
					_show_region_banner(current_region_name, int(reg["rec_level"]))
				_trigger_openworld_chapter_encounter(rid)
			break

func _get_quest_target_pos() -> Vector2:
	if world_zone == "batu_belah":
		return DG_INFINITE_DOOR_POS if chapter >= 10 else DG_BURAGAS_POS
	if chapter <= 2:
		return HUB_GUILD_POS if not ch2_visited["guild"] else (HUB_MERCHANT_POS if not ch2_visited["merchant"] else HUB_BLACKSMITH_POS)
	if chapter == 3 or chapter == 10:
		return OW_BATU_BELAH_POS
	if chapter == 4:
		return OW_HARBOUR_POS
	if chapter == 5:
		return OW_MISTY_WOODS_POS
	if chapter == 6:
		return OW_ISTANA_POS
	if chapter == 7:
		return OW_PUZZLE_GLADE_POS
	if chapter == 8:
		return OW_TASIK_CHINI_POS
	return OW_RAGNAROK_POS

func _update_minimap_dots() -> void:
	if not minimap_panel.visible:
		return
	var qpos := _get_quest_target_pos()
	minimap_quest_dot.position = Vector2(
		clampf(qpos.x / OVERWORLD_SIZE.x * 220.0 - 5.0, 2.0, 208.0),
		clampf(qpos.y / OVERWORLD_SIZE.y * 124.0 - 5.0, 2.0, 112.0)
	)
	var pulse := 0.6 + 0.4 * sin(pulse_t * 6.0)
	minimap_quest_dot.modulate.a = pulse

	for i in range(minimap_hero_dots.size()):
		if i < heroes.size():
			var h := heroes[i]
			minimap_hero_dots[i].visible = true
			minimap_hero_dots[i].position = Vector2(
				clampf(h.position.x / OVERWORLD_SIZE.x * 220.0 - 3.5, 1.0, 212.0),
				clampf(h.position.y / OVERWORLD_SIZE.y * 124.0 - 3.5, 1.0, 116.0)
			)
		else:
			minimap_hero_dots[i].visible = false

func _update_hotbar() -> void:
	if heroes.size() == 0 or hotbar_slots.size() < 6:
		return
	var h := heroes[0]
	var wpath := "res://assets/items/%s.png" % h.weapon_icon_key
	if ResourceLoader.exists(wpath):
		(hotbar_slots[0]["tex"] as TextureRect).texture = load(wpath)
	(hotbar_slots[0]["lbl"] as Label).text = "Lv.%d" % h.weapon_level
	(hotbar_slots[1]["lbl"] as Label).text = "x%d" % int(h.items.get("enchanted_fruit", 0))
	(hotbar_slots[2]["lbl"] as Label).text = "x%d" % int(h.items.get("geliga", 0))
	(hotbar_slots[3]["lbl"] as Label).text = "x%d" % int(h.items.get("elves_mushroom", 0))
	(hotbar_slots[4]["lbl"] as Label).text = "♥%d" % h.lives
	(hotbar_slots[5]["lbl"] as Label).text = "x%d" % h.gems

func _get_quest_compass(hero: HeroUnit) -> String:
	var target := _get_quest_target_pos()
	var diff := target - hero.position
	var dist := diff.length()
	if dist < 130.0:
		return "★ At Quest Objective!"
	var ang := rad_to_deg(diff.angle())
	var arrow := "→ E"
	if ang >= -22.5 and ang < 22.5: arrow = "→ E"
	elif ang >= 22.5 and ang < 67.5: arrow = "↘ SE"
	elif ang >= 67.5 and ang < 112.5: arrow = "↓ S"
	elif ang >= 112.5 and ang < 157.5: arrow = "↙ SW"
	elif ang >= 157.5 or ang < -157.5: arrow = "← W"
	elif ang >= -157.5 and ang < -112.5: arrow = "↖ NW"
	elif ang >= -112.5 and ang < -67.5: arrow = "↑ N"
	else: arrow = "↗ NE"
	return "%s · %dm" % [arrow, int(dist / 10.0)]

func _tick_npc_companion(npc: HeroUnit) -> void:
	var near_enemy: EnemyUnit = null
	var best_d := 340.0
	for e in enemies:
		var d := e.position.distance_to(npc.position)
		if e.target_role_lock == npc.role and d < 520.0:
			near_enemy = e
			break
		if d < best_d:
			best_d = d
			near_enemy = e

	if near_enemy == null:
		if heroes.size() > 0:
			var lead := heroes[0]
			var offset := Vector2(-62.0 if npc.role == "mage" else 62.0, 28.0)
			var diff := (lead.position + offset) - npc.position
			npc.input_vec = diff.normalized() if diff.length() > 42.0 else Vector2.ZERO
		return

	if npc.role == "support" and npc.skills_unlocked and npc.skill2_cd <= 0.0:
		for ally in heroes:
			if not ally.dead_permanently and ally.hp < ally.max_hp * 0.65:
				_perform_hero_skill(npc, 2)
				return

	var to_e := near_enemy.position - npc.position
	var desired := 175.0 if (npc.role == "mage" or npc.role == "support") else 64.0
	npc.input_vec = to_e.normalized() if to_e.length() > desired else Vector2.ZERO
	if to_e.length() <= desired + 52.0:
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
		lbl.text = "%s (%s Lv.%d) · HP %d/%d · ♥%d" % [h.hero_name, h.weapon_name, h.weapon_level, int(h.hp), int(h.max_hp), h.lives]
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
	for c in world_chests:
		if not bool(c["opened"]) and hero.position.distance_to(c["pos"]) < 95.0:
			return "Open Drop Chest"
	var pos := hero.position
	if world_zone == "overworld":
		if pos.distance_to(HUB_GUILD_POS) < 115.0:
			return "Talk: Guild Hall"
		if pos.distance_to(HUB_MERCHANT_POS) < 115.0:
			return "Shop: Puteri Saadong"
		if pos.distance_to(HUB_BLACKSMITH_POS) < 115.0:
			return "Forge: Awang Sulung"
		if pos.distance_to(HUB_SULTAN_POS) < 110.0:
			return "Talk: Sultan Mahmud"
		if pos.distance_to(OW_BATU_BELAH_POS) < 120.0:
			return "Enter Batu Belah Dungeon"
		if pos.distance_to(OW_PUZZLE_GLADE_POS) < 125.0:
			return "Talk: Pak Pandir"
	else:
		if pos.distance_to(DG_EXIT_POS) < 120.0:
			return "Exit to Overworld"
		if pos.distance_to(DG_INFINITE_DOOR_POS) < 140.0:
			return "Enter Infinite Dungeon" if chapter >= 10 else "Inspect Sealed Door"
		if pos.distance_to(DG_BURAGAS_POS) < 120.0 or pos.distance_to(DG_PONTIANAK_POS) < 120.0 or pos.distance_to(DG_BUNIAN_POS) < 120.0:
			return "Select Training Wing"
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
		var next_w := GameData.get_weapon_spec(h.role, mini(5, h.weapon_level + 1))
		states[h.player_id] = {
			"gameId": "masa-kembara",
			"slotRole": h.slot_role,
			"chapter": chapter,
			"chapterTitle": GameData.CHAPTER_TITLES.get(chapter, "Masa Kembara"),
			"locationName": current_region_name,
			"objectiveText": objective_text,
			"uiMode": ui_mode,
			"heroId": h.hero_id if selected_heroes_map.has(h.player_id) else null,
			"heroName": h.hero_name,
			"heroRole": h.role,
			"weaponName": h.weapon_name,
			"weaponLevel": h.weapon_level,
			"weaponIconKey": h.weapon_icon_key,
			"nextWeaponName": str(next_w["name"]),
			"nextWeaponIconKey": str(next_w["icon"]),
			"worldZone": world_zone,
			"questCompass": _get_quest_compass(h),
			"canFastTravel": _can_fast_travel(),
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
			"locationName": current_region_name, "objectiveText": objective_text,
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
				"badge": "%s · %s Lv.%d" % [h.hero_name, h.weapon_name, h.weapon_level]
			}
	for sid in spectator_ids:
		scores[sid] = {"points": 80, "badge": "👀 Kampung Witness"}
	bridge.send_to_host("finish", {"headline": headline, "scores": scores})

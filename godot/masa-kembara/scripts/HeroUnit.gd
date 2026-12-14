class_name HeroUnit
extends CharacterBody2D

var player_id: String = ""
var player_name: String = "Hero"
var slot_role: String = "p1"
var hero_id: String = "hang_tuah"
var hero_name: String = "Tuah"
var role: String = "swordsman"
var is_npc: bool = false

var hp: float = 145.0
var max_hp: float = 145.0
var base_max_hp: float = 145.0
var mp: float = 60.0
var max_mp: float = 60.0
var base_atk: float = 24.0
var move_speed: float = 265.0
var weapon_level: int = 1
var weapon_name: String = "Basic Keris"
var weapon_icon_key: String = "weapon_swordsman_1"

var lives: int = 3
var gems: int = 0
var score: int = 0
var skills_unlocked: bool = false

# Chapter Milestone Passive Unlocks
var bonus_crit: bool = false
var bonus_heal_cd: bool = false
var bonus_mage_dmg: bool = false
var bonus_regen: bool = false

var items: Dictionary = {
	"enchanted_fruit": 1,
	"geliga": 0,
	"elves_mushroom": 0,
	"dragon_heart": 0,
}

# Movement & Combat Timers
var input_vec: Vector2 = Vector2.ZERO
var facing_vec: Vector2 = Vector2.DOWN
var facing_col: int = 0 # 0=Down, 1=Up, 2=Left, 3=Right
var walk_phase: float = 0.0
var atk_cd: float = 0.0
var skill2_cd: float = 0.0
var skill3_cd: float = 0.0
var dodge_cd: float = 0.0
var support_heal_cd: float = 0.0
var speed_mult: float = 1.0
var dodge_timer: float = 0.0
var dodge_vel: Vector2 = Vector2.ZERO
var shield_timer: float = 0.0
var hit_flash: float = 0.0
var action_pose_timer: float = 0.0
var weapon_swing_timer: float = 0.0
var respawn_timer: float = 0.0
var dead_permanently: bool = false

# Visual Nodes
var shadow_poly: Polygon2D
var sprite: Sprite2D
var action_sprite: Sprite2D
var weapon_sprite: Sprite2D
var slash_arc: Line2D
var name_label: Label
var hp_bg: ColorRect
var hp_fill: ColorRect

func setup(pid: String, pname: String, s_role: String, hid: String, npc_flag: bool) -> void:
	player_id = pid
	player_name = pname
	slot_role = s_role
	is_npc = npc_flag
	apply_hero(hid)

func apply_hero(hid: String) -> void:
	hero_id = hid
	var spec: Dictionary = GameData.HEROES.get(hid, GameData.HEROES["hang_tuah"])
	hero_name = str(spec["name"])
	role = str(spec["role"])
	base_max_hp = float(spec["hp"])
	max_mp = float(spec["mp"])
	mp = max_mp
	base_atk = float(spec["atk"])
	move_speed = float(spec["speed"])
	_refresh_weapon_stats(true)
	if is_inside_tree():
		_refresh_visuals()

func set_weapon_level(lv: int) -> void:
	weapon_level = clampi(lv, 1, 5)
	_refresh_weapon_stats(false)
	if is_inside_tree():
		_refresh_weapon_sprite()

func _refresh_weapon_stats(full_heal: bool) -> void:
	var wspec := GameData.get_weapon_spec(role, weapon_level)
	weapon_name = str(wspec["name"])
	weapon_icon_key = str(wspec["icon"])
	var prev_max := max_hp
	max_hp = base_max_hp + float(wspec["hp"])
	if full_heal:
		hp = max_hp
	elif max_hp > prev_max:
		hp = minf(max_hp, hp + (max_hp - prev_max))

func _ready() -> void:
	# Foot-level circle collider against World Obstacles (Layer 1)
	collision_layer = 2
	collision_mask = 1
	var col_shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 12.0
	col_shape.shape = circle
	col_shape.position = Vector2(0, 0)
	add_child(col_shape)

	# Soft Stardew Ground Shadow
	shadow_poly = Polygon2D.new()
	var pts := PackedVector2Array()
	for i in range(14):
		var a := float(i) / 14.0 * TAU
		pts.append(Vector2(cos(a) * 20.0, sin(a) * 8.5 + 3.0))
	shadow_poly.polygon = pts
	shadow_poly.color = Color(0.05, 0.08, 0.14, 0.42)
	add_child(shadow_poly)

	# 4-Direction Extracted Stardew Sprite (256x64 -> 4 cols x 1 row)
	sprite = Sprite2D.new()
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	sprite.hframes = 4
	sprite.vframes = 1
	sprite.scale = Vector2(1.22, 1.22)
	sprite.position = Vector2(0, -34)
	add_child(sprite)

	# Class Action Pose Sprite (shown during slashes/spells/blocks/heals!)
	action_sprite = Sprite2D.new()
	action_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	action_sprite.scale = Vector2(1.18, 1.18)
	action_sprite.position = Vector2(0, -34)
	action_sprite.visible = false
	add_child(action_sprite)

	# Real Lv.1-5 Equipped Weapon Sprite held at side / swung on attack!
	weapon_sprite = Sprite2D.new()
	weapon_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	weapon_sprite.scale = Vector2(0.56, 0.56)
	weapon_sprite.position = Vector2(22, -26)
	weapon_sprite.z_index = 2
	add_child(weapon_sprite)

	# Slash / Spell VFX Arc
	slash_arc = Line2D.new()
	slash_arc.width = 7.0
	slash_arc.default_color = Color(1.0, 0.90, 0.35, 0.92)
	slash_arc.visible = false
	add_child(slash_arc)

	# Crisp Nameplate
	name_label = Label.new()
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.position = Vector2(-84, -84)
	name_label.size = Vector2(168, 20)
	name_label.add_theme_font_size_override("font_size", 12)
	name_label.add_theme_color_override("font_color", Color(1.0, 0.97, 0.86))
	name_label.add_theme_color_override("font_outline_color", Color(0.08, 0.06, 0.1))
	name_label.add_theme_constant_override("outline_size", 4)
	add_child(name_label)

	# Compact HP Bar
	hp_bg = ColorRect.new()
	hp_bg.color = Color(0.08, 0.08, 0.12, 0.88)
	hp_bg.position = Vector2(-24, -67)
	hp_bg.size = Vector2(48, 6)
	add_child(hp_bg)

	hp_fill = ColorRect.new()
	hp_fill.color = Color(0.18, 0.88, 0.42)
	hp_fill.position = Vector2(-23, -66)
	hp_fill.size = Vector2(46, 4)
	add_child(hp_fill)

	_refresh_visuals()

const HERO_ACTION_POSE := {
	"hang_tuah": "action_swordsman",
	"ledang": "action_mage",
	"hang_lekir": "action_tank",
	"mahsuri": "action_support",
}

func _refresh_visuals() -> void:
	var spec: Dictionary = GameData.HEROES.get(hero_id, GameData.HEROES["hang_tuah"])
	var sp_path := "res://assets/sprites/%s.png" % str(spec["sprite"])
	if ResourceLoader.exists(sp_path):
		sprite.texture = load(sp_path)

	# Only use a dedicated action pose when it actually depicts THIS hero (prevents Nadim morphing into Mahsuri!)
	action_sprite.texture = null
	if HERO_ACTION_POSE.has(hero_id):
		var act_path := "res://assets/sprites/%s.png" % str(HERO_ACTION_POSE[hero_id])
		if ResourceLoader.exists(act_path):
			action_sprite.texture = load(act_path)

	_refresh_weapon_sprite()
	if is_npc:
		name_label.text = "[NPC] %s" % hero_name
	else:
		name_label.text = "%s (%s)" % [player_name, hero_name]

func _refresh_weapon_sprite() -> void:
	var w_path := "res://assets/items/%s.png" % weapon_icon_key
	if ResourceLoader.exists(w_path):
		weapon_sprite.texture = load(w_path)

func get_effective_atk() -> float:
	var wspec := GameData.get_weapon_spec(role, weapon_level)
	var dmg := base_atk + float(wspec["atk"])
	if role == "mage" and bonus_mage_dmg:
		dmg *= 1.32
	if role == "swordsman" and bonus_crit and randf() < 0.38:
		dmg *= 1.65
	return dmg

func get_skill2_max_cd() -> float:
	return 3.2 if (bonus_heal_cd and (role == "tank" or role == "support")) else 4.8

func get_skill3_max_cd() -> float:
	return 6.8 if (bonus_heal_cd and (role == "tank" or role == "support")) else 9.5

func trigger_slash_visual(col: Color, use_action_pose: bool = false) -> void:
	weapon_swing_timer = 0.24
	if use_action_pose and action_sprite.texture != null:
		action_pose_timer = 0.28
	slash_arc.default_color = col
	var ang := facing_vec.angle()
	var pts := PackedVector2Array()
	for i in range(8):
		var a := ang - 0.95 + (float(i) / 7.0) * 1.9
		pts.append(Vector2(0, -26) + Vector2(cos(a), sin(a)) * 46.0)
	slash_arc.points = pts
	slash_arc.visible = true

func take_damage(amount: float) -> bool:
	if dead_permanently or respawn_timer > 0.0 or dodge_timer > 0.0:
		return false
	if role == "tank" and randf() < 0.22:
		return false
	var final_dmg := amount * (0.45 if shield_timer > 0.0 else 1.0)
	hp = maxf(0.0, hp - final_dmg)
	hit_flash = 0.18
	if hp <= 0.0:
		lives -= 1
		if lives > 0:
			respawn_timer = 2.6
		else:
			dead_permanently = true
		return true
	return false

func heal_amount(amount: float) -> void:
	if dead_permanently or respawn_timer > 0.0:
		return
	hp = minf(max_hp, hp + amount)

func tick_unit(delta: float, world_bounds: Rect2) -> void:
	atk_cd = maxf(0.0, atk_cd - delta)
	skill2_cd = maxf(0.0, skill2_cd - delta)
	skill3_cd = maxf(0.0, skill3_cd - delta)
	dodge_cd = maxf(0.0, dodge_cd - delta)
	support_heal_cd = maxf(0.0, support_heal_cd - delta)
	shield_timer = maxf(0.0, shield_timer - delta)
	hit_flash = maxf(0.0, hit_flash - delta)
	action_pose_timer = maxf(0.0, action_pose_timer - delta)

	if weapon_swing_timer > 0.0:
		weapon_swing_timer = maxf(0.0, weapon_swing_timer - delta)
		if weapon_swing_timer <= 0.0:
			slash_arc.visible = false

	if respawn_timer > 0.0:
		respawn_timer -= delta
		modulate.a = 0.35
		hp_fill.size.x = 0.0
		if respawn_timer <= 0.0 and not dead_permanently:
			hp = max_hp
			mp = max_mp
			shield_timer = 2.5
			modulate.a = 1.0
			hp_fill.size.x = 46.0
		return

	if dead_permanently:
		modulate = Color(0.5, 0.5, 0.5, 0.4)
		hp_fill.size.x = 0.0
		return

	# Passive HP & MP Regen (Support & Tank always regen slowly from start!)
	mp = minf(max_mp, mp + delta * 5.0)
	if role == "tank" or role == "support":
		var regen_rate := 2.4
		if bonus_heal_cd:
			regen_rate += 1.4
		if bonus_regen:
			regen_rate += 2.2
		hp = minf(max_hp, hp + delta * regen_rate)
	elif bonus_regen:
		hp = minf(max_hp, hp + delta * 3.8)

	# Smooth Stardew 8-way acceleration & real move_and_slide() collision physics
	var desired := Vector2.ZERO
	if dodge_timer > 0.0:
		dodge_timer -= delta
		desired = dodge_vel
	elif input_vec.length() > 0.08:
		var dir := input_vec.normalized()
		facing_vec = dir
		desired = dir * move_speed * speed_mult
		if absf(dir.x) > absf(dir.y):
			facing_col = 3 if dir.x > 0.0 else 2
		else:
			facing_col = 0 if dir.y > 0.0 else 1
	speed_mult = 1.0

	velocity = velocity.lerp(desired, clampf(delta * 15.0, 0.0, 1.0))
	move_and_slide()
	position.x = clampf(position.x, world_bounds.position.x, world_bounds.end.x)
	position.y = clampf(position.y, world_bounds.position.y, world_bounds.end.y)

	# Lively Stardew 4-dir walk bobbing + subtle step tilt
	var moving := velocity.length() > 18.0
	if moving:
		walk_phase += delta * 13.5
		sprite.position.y = -34.0 - absf(sin(walk_phase)) * 4.2
		sprite.rotation = sin(walk_phase) * 0.065
	else:
		walk_phase = 0.0
		sprite.position.y = lerpf(sprite.position.y, -34.0, delta * 12.0)
		sprite.rotation = lerpf(sprite.rotation, 0.0, delta * 12.0)

	sprite.frame = facing_col

	# Action pose vs 4-dir walking sprite
	if action_pose_timer > 0.0 and action_sprite.texture != null:
		sprite.visible = false
		action_sprite.visible = true
		action_sprite.flip_h = facing_vec.x < -0.1
	else:
		sprite.visible = true
		action_sprite.visible = false

	# Position & swing exact Lv.1-5 Weapon Sprite!
	var side_x := -22.0 if facing_vec.x < -0.15 else 22.0
	weapon_sprite.flip_h = side_x < 0.0
	var has_builtin_prop := hero_id in ["hang_nadim", "hang_kasturi", "hang_lekiu", "mayang_selida"]
	if weapon_swing_timer > 0.0:
		weapon_sprite.visible = true
		var prog := 1.0 - (weapon_swing_timer / 0.24)
		var swing_ang := facing_vec.angle() - 1.0 + prog * 2.2
		weapon_sprite.position = Vector2(0, -26) + Vector2(cos(swing_ang), sin(swing_ang)) * 34.0
		weapon_sprite.rotation = swing_ang + 0.65
		weapon_sprite.scale = Vector2(0.76, 0.76)
	else:
		weapon_sprite.visible = (not has_builtin_prop) or (weapon_level >= 2)
		weapon_sprite.position = Vector2(side_x, -26.0 + sin(walk_phase) * 2.0)
		weapon_sprite.rotation = -0.25 if side_x < 0.0 else 0.25
		weapon_sprite.scale = Vector2(0.52, 0.52)

	# Color Modulate (Hit flash / Shield aura)
	if hit_flash > 0.0:
		modulate = Color(1.6, 0.55, 0.55, 1.0)
	elif shield_timer > 0.0:
		modulate = Color(0.82, 0.96, 1.28, 1.0)
	else:
		modulate = Color(1, 1, 1, 1)

	hp_fill.size.x = 46.0 * clampf(hp / maxf(1.0, max_hp), 0.0, 1.0)
	hp_fill.color = Color(0.18, 0.88, 0.42) if (hp / maxf(1.0, max_hp)) > 0.35 else Color(0.95, 0.25, 0.25)

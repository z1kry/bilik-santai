class_name HeroUnit
extends CharacterBody2D

var player_id: String = ""
var player_name: String = ""
var slot_role: String = "p1" # p1, p2, p3, npc
var is_npc: bool = false
var hero_id: String = "hang_tuah"
var hero_name: String = "Hang Tuah"
var role: String = "swordsman"
var weapon_name: String = "Basic Keris"
var weapon_level: int = 1

var hp: float = 140.0
var max_hp: float = 140.0
var mp: float = 60.0
var max_mp: float = 60.0
var lives: int = 3
var base_atk: float = 24.0
var move_speed: float = 235.0
var gold: int = 200
var gems: int = 0
var score: int = 0

var skills_unlocked: bool = false
var bonus_crit: bool = false
var bonus_heal_cd: bool = false
var bonus_mage_dmg: bool = false
var bonus_regen: bool = false

var items: Dictionary = {
	"enchanted_fruit": 1,
	"geliga": 1,
	"elves_mushroom": 0,
	"dragon_heart": 0
}

var input_vec: Vector2 = Vector2.ZERO
var facing_dir: int = 0 # 0=down, 1=up, 2=left, 3=right
var facing_vec: Vector2 = Vector2.DOWN

var atk_cd: float = 0.0
var skill2_cd: float = 0.0
var skill3_cd: float = 0.0
var dodge_cd: float = 0.0
var dodge_timer: float = 0.0
var dodge_vel: Vector2 = Vector2.ZERO
var action_anim_timer: float = 0.0
var shield_timer: float = 0.0
var invuln_timer: float = 0.0
var anim_accum: float = 0.0
var walk_step: int = 0
var dead_permanently: bool = false
var respawn_timer: float = 0.0

var sprite: Sprite2D
var name_label: Label
var hp_bg: ColorRect
var hp_fill: ColorRect
var shield_ring: Line2D
var slash_fx: Line2D

func setup(p_id: String, p_name: String, p_slot: String, p_hero_id: String, p_is_npc: bool) -> void:
	player_id = p_id
	player_name = p_name
	slot_role = p_slot
	is_npc = p_is_npc
	apply_hero(p_hero_id)

func apply_hero(p_hero_id: String) -> void:
	hero_id = p_hero_id
	var data: Dictionary = GameData.HEROES.get(p_hero_id, GameData.HEROES["hang_tuah"])
	hero_name = str(data["name"])
	role = str(data["role"])
	weapon_name = str(data["weapon"])
	max_hp = float(data["hp"])
	hp = max_hp
	max_mp = float(data["mp"])
	mp = max_mp
	base_atk = float(data["atk"])
	move_speed = float(data["speed"])

	if sprite != null:
		var path := "res://assets/sprites/%s.png" % hero_id
		if ResourceLoader.exists(path):
			sprite.texture = load(path)
	if name_label != null:
		name_label.text = "%s (%s)" % [player_name if not is_npc else hero_name, role.capitalize()]

func _ready() -> void:
	y_sort_enabled = false
	collision_layer = 2
	collision_mask = 1

	var col := CollisionShape2D.new()
	var shape := CircleShape2D.new()
	shape.radius = 16.0
	col.shape = shape
	col.position = Vector2(0, -4)
	add_child(col)

	sprite = Sprite2D.new()
	sprite.hframes = 4
	sprite.vframes = 4
	sprite.scale = Vector2(2.35, 2.35)
	sprite.position = Vector2(0, -24)
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var tex_path := "res://assets/sprites/%s.png" % hero_id
	if ResourceLoader.exists(tex_path):
		sprite.texture = load(tex_path)
	add_child(sprite)

	shield_ring = Line2D.new()
	shield_ring.width = 3.0
	shield_ring.default_color = Color(0.22, 0.88, 1.0, 0.85)
	var pts := PackedVector2Array()
	for i in range(25):
		var a := float(i) / 24.0 * TAU
		pts.append(Vector2(cos(a) * 30.0, sin(a) * 18.0 - 12.0))
	shield_ring.points = pts
	shield_ring.visible = false
	add_child(shield_ring)

	slash_fx = Line2D.new()
	slash_fx.width = 6.0
	slash_fx.default_color = Color(1.0, 0.88, 0.35, 0.9)
	slash_fx.visible = false
	add_child(slash_fx)

	hp_bg = ColorRect.new()
	hp_bg.color = Color(0.08, 0.1, 0.14, 0.85)
	hp_bg.size = Vector2(52, 6)
	hp_bg.position = Vector2(-26, -64)
	add_child(hp_bg)

	hp_fill = ColorRect.new()
	hp_fill.color = Color(0.22, 0.86, 0.38, 1.0)
	hp_fill.size = Vector2(50, 4)
	hp_fill.position = Vector2(-25, -63)
	add_child(hp_fill)

	name_label = Label.new()
	name_label.text = "%s (%s)" % [player_name if not is_npc else hero_name, role.capitalize()]
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.position = Vector2(-68, -82)
	name_label.size = Vector2(136, 18)
	name_label.add_theme_font_size_override("font_size", 11)
	name_label.add_theme_color_override("font_color", Color(1, 0.98, 0.9))
	name_label.add_theme_color_override("font_outline_color", Color(0.06, 0.09, 0.14))
	name_label.add_theme_constant_override("outline_size", 3)
	add_child(name_label)

func get_effective_atk() -> float:
	var lvl_mult := 1.0 + float(weapon_level - 1) * 0.24
	var dmg := base_atk * lvl_mult
	if role == "mage" and bonus_mage_dmg:
		dmg *= 1.38
	if role == "swordsman" and bonus_crit and randf() < 0.38:
		dmg *= 1.65
	return dmg

func get_skill2_max_cd() -> float:
	var base := 4.8
	if role == "mage":
		base = maxf(2.2, 4.6 - float(weapon_level - 1) * 0.45)
	elif (role == "support" or role == "tank") and bonus_heal_cd:
		base *= 0.65
	return base

func get_skill3_max_cd() -> float:
	var base := 8.5
	if role == "mage":
		base = maxf(4.2, 8.2 - float(weapon_level - 1) * 0.65)
	elif (role == "support" or role == "tank") and bonus_heal_cd:
		base *= 0.68
	return base

func trigger_slash_visual(col: Color) -> void:
	action_anim_timer = 0.22
	slash_fx.default_color = col
	var pts := PackedVector2Array()
	var base_a := facing_vec.angle()
	for i in range(9):
		var a := base_a - 0.95 + (float(i) / 8.0) * 1.9
		pts.append(Vector2(cos(a) * 44.0, sin(a) * 32.0 - 16.0))
	slash_fx.points = pts
	slash_fx.visible = true

func take_damage(raw_dmg: float) -> void:
	if dead_permanently or respawn_timer > 0.0 or invuln_timer > 0.0 or dodge_timer > 0.0:
		return
	# Bless Shield dodge chance scales with weapon level
	if role == "tank":
		var dodge_chance := 0.10 + float(weapon_level - 1) * 0.07 + (0.12 if bonus_heal_cd else 0.0)
		if randf() < dodge_chance:
			invuln_timer = 0.35
			return
	var mult := 0.42 if shield_timer > 0.0 else 1.0
	var final_dmg := maxf(2.0, raw_dmg * mult)
	hp = maxf(0.0, hp - final_dmg)
	invuln_timer = 0.55
	sprite.modulate = Color(1.0, 0.42, 0.42)
	if hp <= 0.0:
		lives = maxi(0, lives - 1)
		if lives > 0:
			respawn_timer = 2.6
			visible = false
		else:
			dead_permanently = true
			visible = false

func heal_amount(amount: float) -> void:
	if dead_permanently or respawn_timer > 0.0:
		return
	hp = minf(max_hp, hp + amount)
	sprite.modulate = Color(0.55, 1.0, 0.65)

func tick_unit(delta: float, arena_bounds: Rect2) -> void:
	atk_cd = maxf(0.0, atk_cd - delta)
	skill2_cd = maxf(0.0, skill2_cd - delta)
	skill3_cd = maxf(0.0, skill3_cd - delta)
	dodge_cd = maxf(0.0, dodge_cd - delta)
	shield_timer = maxf(0.0, shield_timer - delta)
	invuln_timer = maxf(0.0, invuln_timer - delta)
	action_anim_timer = maxf(0.0, action_anim_timer - delta)
	mp = minf(max_mp, mp + delta * 6.5)

	if bonus_regen and not dead_permanently and respawn_timer <= 0.0:
		hp = minf(max_hp, hp + delta * 3.8)
	elif bonus_heal_cd and (role == "support" or role == "tank") and not dead_permanently and respawn_timer <= 0.0:
		hp = minf(max_hp, hp + delta * 2.5)

	if respawn_timer > 0.0:
		respawn_timer -= delta
		if respawn_timer <= 0.0 and not dead_permanently:
			hp = max_hp
			invuln_timer = 1.8
			visible = true
		return

	if dead_permanently:
		return

	# Stardew Valley tactile 8-way acceleration & friction
	if dodge_timer > 0.0:
		dodge_timer -= delta
		velocity = dodge_vel
	else:
		var target_vel := input_vec.normalized() * move_speed if input_vec.length() > 0.08 else Vector2.ZERO
		var rate := 1650.0 if target_vel.length() > 1.0 else 1450.0
		velocity = velocity.move_toward(target_vel, rate * delta)

	move_and_slide()
	position.x = clampf(position.x, arena_bounds.position.x, arena_bounds.end.x)
	position.y = clampf(position.y, arena_bounds.position.y, arena_bounds.end.y)

	# 4-Direction Facing & Walk Cycle
	if velocity.length() > 18.0:
		facing_vec = velocity.normalized()
		if absf(velocity.x) > absf(velocity.y):
			facing_dir = 3 if velocity.x > 0.0 else 2
		else:
			facing_dir = 0 if velocity.y > 0.0 else 1
		anim_accum += delta * 8.5
		walk_step = 1 if int(anim_accum) % 2 == 0 else 2
	else:
		walk_step = 0

	var col_frame := 3 if action_anim_timer > 0.0 else walk_step
	sprite.frame = facing_dir * 4 + col_frame
	sprite.modulate = sprite.modulate.lerp(Color(1, 1, 1, 1), minf(1.0, delta * 9.0))
	shield_ring.visible = shield_timer > 0.0
	slash_fx.visible = action_anim_timer > 0.0

	var pct := clampf(hp / maxf(1.0, max_hp), 0.0, 1.0)
	hp_fill.size.x = 50.0 * pct
	hp_fill.color = Color(0.22, 0.86, 0.38) if pct > 0.35 else Color(0.95, 0.28, 0.28)

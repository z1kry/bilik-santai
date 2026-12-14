class_name EnemyUnit
extends CharacterBody2D

var enemy_id: String = ""
var kind: String = "buragas"
var display_name: String = "Buragas"
var is_boss: bool = false
var is_roaming: bool = false
var region_id: String = ""
var home_pos: Vector2 = Vector2.ZERO
var aggro_radius: float = 340.0

var hp: float = 60.0
var max_hp: float = 60.0
var atk_dmg: float = 10.0
var move_speed: float = 105.0
var atk_cd: float = 0.6
var special_cd: float = 2.6
var stun_timer: float = 0.0
var hit_flash: float = 0.0
var anim_t: float = 0.0
var knock_vel: Vector2 = Vector2.ZERO
var patrol_dir: Vector2 = Vector2.RIGHT
var patrol_timer: float = 1.5

# Special Mechanics (Chapter 8 Naga Tasik Chini & Chapter 9 Ragnarok)
var naga_mode: bool = false
var naga_sustain_left: float = 120.0
var naga_tired: bool = false
var naga_finisher_only: bool = false
var target_role_lock: String = ""

var is_4dir_sheet: bool = false
var shadow_poly: Polygon2D
var sprite: Sprite2D
var label: Label
var hp_bg: ColorRect
var hp_fill: ColorRect

const FOUR_DIR_KINDS := ["pirate", "orang_minyak", "guard", "vampire"]

func setup(eid: String, k: String, title: String, max_h: float, dmg: float, spd: float, boss_flag: bool) -> void:
	enemy_id = eid
	kind = k
	display_name = title
	max_hp = max_h
	hp = max_h
	atk_dmg = dmg
	move_speed = spd
	is_boss = boss_flag
	is_4dir_sheet = (k in FOUR_DIR_KINDS)

func _ready() -> void:
	home_pos = position
	collision_layer = 4
	collision_mask = 1
	var col_shape := CollisionShape2D.new()
	var circle := CircleShape2D.new()
	circle.radius = 18.0 if is_boss else 13.0
	col_shape.shape = circle
	add_child(col_shape)

	var sc := 1.68 if is_boss else 1.15
	if kind == "naga":
		sc = 2.1

	shadow_poly = Polygon2D.new()
	var pts := PackedVector2Array()
	for i in range(14):
		var a := float(i) / 14.0 * TAU
		pts.append(Vector2(cos(a) * (26.0 * sc * 0.65), sin(a) * (10.0 * sc * 0.65) + 4.0))
	shadow_poly.polygon = pts
	shadow_poly.color = Color(0.04, 0.05, 0.08, 0.45)
	add_child(shadow_poly)

	sprite = Sprite2D.new()
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	sprite.hframes = 4 if is_4dir_sheet else 1
	sprite.vframes = 1
	sprite.scale = Vector2(sc, sc)
	sprite.position = Vector2(0, -34.0 * sc * 0.85)
	var sp_path := "res://assets/sprites/mob_%s.png" % kind
	if ResourceLoader.exists(sp_path):
		sprite.texture = load(sp_path)
	add_child(sprite)

	label = Label.new()
	label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	label.position = Vector2(-95, -80 * sc * 0.85)
	label.size = Vector2(190, 20)
	label.text = display_name
	label.add_theme_font_size_override("font_size", 13 if is_boss else 11)
	label.add_theme_color_override("font_color", Color(1.0, 0.84, 0.4) if is_boss else Color(1.0, 0.88, 0.88))
	label.add_theme_color_override("font_outline_color", Color(0.08, 0.03, 0.06))
	label.add_theme_constant_override("outline_size", 4)
	add_child(label)

	var bar_w := 76.0 if is_boss else 46.0
	hp_bg = ColorRect.new()
	hp_bg.color = Color(0.08, 0.06, 0.1, 0.9)
	hp_bg.position = Vector2(-bar_w * 0.5, -62 * sc * 0.85)
	hp_bg.size = Vector2(bar_w, 6)
	add_child(hp_bg)

	hp_fill = ColorRect.new()
	hp_fill.color = Color(0.95, 0.24, 0.24)
	hp_fill.position = Vector2(-bar_w * 0.5 + 1.0, -61 * sc * 0.85)
	hp_fill.size = Vector2(bar_w - 2.0, 4)
	add_child(hp_fill)

func take_hit(raw_dmg: float, attacker_role: String, knock: Vector2) -> Dictionary:
	var dealt := raw_dmg
	var msg := ""
	if naga_mode:
		if not naga_tired:
			dealt = raw_dmg * 0.08
			msg = "Naga's scales deflect blows! Survive %ds!" % int(ceilf(naga_sustain_left))
		elif naga_finisher_only and attacker_role != "swordsman":
			dealt = 0.0
			msg = "Only the Swordsman can deal the finishing blow to Naga!"
	elif target_role_lock != "" and attacker_role != target_role_lock:
		dealt = raw_dmg * 0.35

	hp = maxf(0.0, hp - dealt)
	if naga_mode and naga_tired and hp <= max_hp * 0.14 and attacker_role != "swordsman":
		hp = maxf(1.0, max_hp * 0.12)
		naga_finisher_only = true
		msg = "Naga is staggered! Swordsman — finish it with your Keris!"

	hit_flash = 0.16
	knock_vel = knock * (0.25 if is_boss else 1.0)
	return {"dealt": dealt, "killed": hp <= 0.0, "msg": msg}

func tick_enemy(delta: float, target: HeroUnit, world_bounds: Rect2) -> void:
	atk_cd = maxf(0.0, atk_cd - delta)
	special_cd = maxf(0.0, special_cd - delta)
	stun_timer = maxf(0.0, stun_timer - delta)
	hit_flash = maxf(0.0, hit_flash - delta)
	knock_vel = knock_vel.lerp(Vector2.ZERO, clampf(delta * 10.0, 0.0, 1.0))

	if naga_mode and not naga_tired:
		naga_sustain_left = maxf(0.0, naga_sustain_left - delta)
		if naga_sustain_left <= 0.0:
			naga_tired = true

	var move_dir := Vector2.ZERO
	var spd := move_speed
	if stun_timer <= 0.0:
		var chase := false
		if target != null:
			var d_target := position.distance_to(target.position)
			if not is_roaming or d_target <= aggro_radius or hp < max_hp:
				if not is_roaming or position.distance_to(home_pos) <= aggro_radius * 1.9:
					chase = true
		if chase and target != null:
			var to_t := target.position - position
			if to_t.length() > (66.0 if is_boss else 36.0):
				move_dir = to_t.normalized()
		elif is_roaming:
			patrol_timer -= delta
			if patrol_timer <= 0.0:
				patrol_timer = randf_range(1.6, 3.2)
				var to_home := home_pos - position
				if to_home.length() > 140.0:
					patrol_dir = to_home.normalized()
				else:
					var a := randf() * TAU
					patrol_dir = Vector2(cos(a), sin(a))
			move_dir = patrol_dir
			spd = move_speed * 0.42

	var desired := move_dir * spd + knock_vel
	velocity = velocity.lerp(desired, clampf(delta * 10.0, 0.0, 1.0))
	move_and_slide()
	position.x = clampf(position.x, world_bounds.position.x, world_bounds.end.x)
	position.y = clampf(position.y, world_bounds.position.y, world_bounds.end.y)

	# Lively walk/hover animation & directional facing
	var sc := 1.68 if is_boss else 1.15
	if kind == "naga":
		sc = 2.1
	anim_t += delta * (9.5 if velocity.length() > 16.0 else 4.2)
	var bob := sin(anim_t) * (4.0 if velocity.length() > 16.0 else 1.8)
	sprite.position.y = -34.0 * sc * 0.85 + bob
	sprite.rotation = sin(anim_t) * (0.05 if velocity.length() > 16.0 else 0.0)

	if is_4dir_sheet:
		if velocity.length() > 10.0:
			if absf(velocity.x) > absf(velocity.y):
				sprite.frame = 3 if velocity.x > 0.0 else 2
			else:
				sprite.frame = 0 if velocity.y > 0.0 else 1
	else:
		if absf(velocity.x) > 8.0:
			sprite.flip_h = velocity.x < 0.0

	if hit_flash > 0.0:
		modulate = Color(1.7, 0.5, 0.5, 1.0)
	elif naga_mode and naga_tired:
		modulate = Color(1.15, 0.9, 0.55, 1.0)
	else:
		modulate = Color(1, 1, 1, 1)

	var bar_w := 74.0 if is_boss else 44.0
	hp_fill.size.x = bar_w * clampf(hp / maxf(1.0, max_hp), 0.0, 1.0)

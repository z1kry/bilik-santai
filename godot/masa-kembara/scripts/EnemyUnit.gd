class_name EnemyUnit
extends CharacterBody2D

var enemy_id: int = 0
var kind: String = "buragas"
var display_name: String = "Buragas"
var is_boss: bool = false
var target_role_lock: String = "" # "", "swordsman", "mage" (Chapter 9 Ragnarok!)
var naga_mode: bool = false # Chapter 8 Naga Tasik Chini 3-phase dragon!
var naga_sustain_left: float = 0.0
var naga_tired: bool = false
var naga_finisher_only: bool = false

var hp: float = 80.0
var max_hp: float = 80.0
var move_speed: float = 115.0
var atk_dmg: float = 12.0
var atk_cd: float = 0.8
var special_cd: float = 2.6
var anim_t: float = 0.0
var stun_timer: float = 0.0

var sprite: Sprite2D
var hp_bg: ColorRect
var hp_fill: ColorRect
var name_label: Label

func setup(p_id: int, p_kind: String, p_name: String, p_hp: float, p_dmg: float, p_speed: float, p_boss: bool) -> void:
	enemy_id = p_id
	kind = p_kind
	display_name = p_name
	max_hp = p_hp
	hp = p_hp
	atk_dmg = p_dmg
	move_speed = p_speed
	is_boss = p_boss

func _ready() -> void:
	collision_layer = 4
	collision_mask = 1

	var col := CollisionShape2D.new()
	var shape := CircleShape2D.new()
	shape.radius = 28.0 if is_boss else 16.0
	col.shape = shape
	add_child(col)

	sprite = Sprite2D.new()
	sprite.hframes = 4
	sprite.vframes = 1
	var sc := 2.8 if is_boss else 1.8
	if kind == "naga":
		sc = 3.5
	sprite.scale = Vector2(sc, sc)
	sprite.position = Vector2(0, -28 if is_boss else -18)
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	var tex_path := "res://assets/sprites/mob_%s.png" % kind
	if ResourceLoader.exists(tex_path):
		sprite.texture = load(tex_path)
	add_child(sprite)

	hp_bg = ColorRect.new()
	hp_bg.color = Color(0.08, 0.08, 0.12, 0.85)
	hp_bg.size = Vector2(80 if is_boss else 46, 7)
	hp_bg.position = Vector2(-40 if is_boss else -23, -84 if is_boss else -52)
	add_child(hp_bg)

	hp_fill = ColorRect.new()
	hp_fill.color = Color(0.95, 0.25, 0.25)
	hp_fill.size = Vector2(78 if is_boss else 44, 5)
	hp_fill.position = Vector2(-39 if is_boss else -22, -83 if is_boss else -51)
	add_child(hp_fill)

	name_label = Label.new()
	name_label.text = display_name
	name_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	name_label.position = Vector2(-80, -104 if is_boss else -70)
	name_label.size = Vector2(160, 18)
	name_label.add_theme_font_size_override("font_size", 12 if is_boss else 10)
	name_label.add_theme_color_override("font_color", Color(1.0, 0.88, 0.4) if is_boss else Color(1, 0.92, 0.92))
	name_label.add_theme_color_override("font_outline_color", Color(0.08, 0.05, 0.05))
	name_label.add_theme_constant_override("outline_size", 3)
	add_child(name_label)

func take_hit(raw_dmg: float, attacker_role: String, knock_vec: Vector2) -> Dictionary:
	# Chapter 8 Naga Tasik Chini authentic Excel rules!
	if naga_mode:
		if not naga_tired:
			# Phase 1: Dragon scales deflect damage while players sustain 2 min until tired!
			sprite.modulate = Color(0.55, 0.9, 1.0)
			return {"dealt": 0.0, "killed": false, "msg": "Naga scales deflect! Survive until it tires!"}
		if naga_finisher_only:
			if attacker_role != "swordsman":
				sprite.modulate = Color(1.0, 0.85, 0.35)
				return {"dealt": 0.0, "killed": false, "msg": "Only the SWORDSMAN can sever the Dragon's head!"}
			hp = 0.0
			return {"dealt": raw_dmg, "killed": true, "msg": "SWORDSMAN BEHEADED NAGA TASIK CHINI!"}

	# Chapter 9 Ragnarok Role-Specific Damage Boost
	var mult := 1.0
	if target_role_lock != "" and attacker_role != target_role_lock:
		mult = 0.35

	var dealt := maxf(1.0, raw_dmg * mult)
	hp = maxf(0.0, hp - dealt)
	position += knock_vec * (0.25 if is_boss else 1.0)
	sprite.modulate = Color(1.0, 0.38, 0.38)

	if naga_mode and naga_tired and hp <= max_hp * 0.15 and hp > 0.0:
		naga_finisher_only = true
		return {"dealt": dealt, "killed": false, "msg": "NAGA WEAKENED! Swordsman—finish the Dragon!"}

	return {"dealt": dealt, "killed": hp <= 0.0, "msg": ""}

func tick_enemy(delta: float, target: HeroUnit, arena_bounds: Rect2) -> void:
	atk_cd = maxf(0.0, atk_cd - delta)
	special_cd = maxf(0.0, special_cd - delta)
	stun_timer = maxf(0.0, stun_timer - delta)
	anim_t += delta * 6.0
	sprite.frame = int(anim_t) % 4
	sprite.modulate = sprite.modulate.lerp(Color(1, 1, 1, 1), minf(1.0, delta * 8.0))

	if naga_mode and not naga_tired:
		naga_sustain_left = maxf(0.0, naga_sustain_left - delta)
		if naga_sustain_left <= 0.0:
			naga_tired = true

	if stun_timer > 0.0 or target == null:
		return

	var to_target := target.position - position
	var dist := to_target.length()
	var spd := move_speed * (0.55 if (naga_mode and naga_tired) else 1.0)
	if dist > (62.0 if is_boss else 36.0):
		velocity = to_target.normalized() * spd
		move_and_slide()
		sprite.flip_h = velocity.x < -5.0
	position.x = clampf(position.x, arena_bounds.position.x, arena_bounds.end.x)
	position.y = clampf(position.y, arena_bounds.position.y, arena_bounds.end.y)

	var pct := clampf(hp / maxf(1.0, max_hp), 0.0, 1.0)
	hp_fill.size.x = (78.0 if is_boss else 44.0) * pct

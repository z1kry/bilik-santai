extends CharacterBody3D
class_name Fighter

enum State {
	IDLE,
	WALK,
	JUMP,
	PUNCH,
	KICK,
	BLOCK,
	SUPER,
	HITSTUN,
	KO,
}

const GRAVITY: float = 29.0
const WALK_SPEED: float = 6.2
const JUMP_VEL: float = 12.2
const STAGE_HALF_X: float = 6.6
const MAX_HP: float = 100.0
const MAX_SUPER: float = 100.0

var slot: int = 1
var display_name: String = "Player 1"
var accent_color: Color = Color("#FF7A1A")
var facing: int = 1 # +1 faces right (+X), -1 faces left (-X)

var hp: float = MAX_HP
var super_meter: float = 0.0
var damage_dealt: float = 0.0
var state: State = State.IDLE
var state_timer: float = 0.0
var hit_registered: bool = false
var flash_timer: float = 0.0
var anim_t: float = 0.0
var combo_step: int = 0

# Live controller state
var inp_move_x: float = 0.0
var inp_block: bool = false
var inp_jump_queued: bool = false
var inp_punch_queued: bool = false
var inp_kick_queued: bool = false
var inp_super_queued: bool = false

# 3D articulated rig nodes
var visual_root: Node3D
var torso_pivot: Node3D
var head_pivot: Node3D
var ribbon_a: Node3D
var ribbon_b: Node3D
var left_shoulder: Node3D
var right_shoulder: Node3D
var left_hip: Node3D
var right_hip: Node3D
var shield_dome: MeshInstance3D
var super_aura: MeshInstance3D
var strike_arc: MeshInstance3D

var _body_mat: StandardMaterial3D
var _accent_mat: StandardMaterial3D
var _glove_mat: StandardMaterial3D
var _flash_mat: StandardMaterial3D
var _strike_mat: StandardMaterial3D
var _body_meshes: Array[MeshInstance3D] = []

func _ready() -> void:
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.45
	cap.height = 1.9
	col.shape = cap
	col.position = Vector3(0.0, 0.95, 0.0)
	add_child(col)
	_build_visual_rig()

func configure(p_slot: int, p_name: String, p_color: Color) -> void:
	slot = p_slot
	display_name = p_name
	accent_color = p_color
	if _accent_mat != null:
		_accent_mat.albedo_color = accent_color
		_accent_mat.emission = accent_color * 0.35
	if _glove_mat != null:
		_glove_mat.albedo_color = accent_color.lightened(0.18)
		_glove_mat.emission = accent_color * 0.45

func reset_for_round(spawn_x: float, start_facing: int) -> void:
	global_position = Vector3(spawn_x, 0.05, 0.0)
	velocity = Vector3.ZERO
	facing = start_facing
	hp = MAX_HP
	state = State.IDLE
	state_timer = 0.0
	hit_registered = false
	flash_timer = 0.0
	inp_move_x = 0.0
	inp_block = false
	inp_jump_queued = false
	inp_punch_queued = false
	inp_kick_queued = false
	inp_super_queued = false
	if visual_root != null:
		visual_root.rotation = Vector3(0.0, 0.0 if facing == 1 else PI, 0.0)

func apply_input(data: Dictionary) -> void:
	inp_move_x = clampf(float(data.get("moveX", 0.0)), -1.0, 1.0)
	inp_block = bool(data.get("block", false))
	if bool(data.get("jump", false)):
		inp_jump_queued = true
	if bool(data.get("punch", false)):
		inp_punch_queued = true
	if bool(data.get("kick", false)):
		inp_kick_queued = true
	if bool(data.get("special", false)):
		inp_super_queued = true

func _build_visual_rig() -> void:
	visual_root = Node3D.new()
	add_child(visual_root)

	_body_mat = StandardMaterial3D.new()
	_body_mat.albedo_color = Color("#1E293B")
	_body_mat.roughness = 0.45

	var skin_mat := StandardMaterial3D.new()
	skin_mat.albedo_color = Color("#FDE68A")
	skin_mat.roughness = 0.55

	var dark_mat := StandardMaterial3D.new()
	dark_mat.albedo_color = Color("#0F172A")
	dark_mat.roughness = 0.4

	_accent_mat = StandardMaterial3D.new()
	_accent_mat.albedo_color = accent_color
	_accent_mat.emission_enabled = true
	_accent_mat.emission = accent_color * 0.35
	_accent_mat.roughness = 0.35

	_glove_mat = StandardMaterial3D.new()
	_glove_mat.albedo_color = accent_color.lightened(0.18)
	_glove_mat.emission_enabled = true
	_glove_mat.emission = accent_color * 0.45
	_glove_mat.roughness = 0.25

	_flash_mat = StandardMaterial3D.new()
	_flash_mat.albedo_color = Color.WHITE
	_flash_mat.emission_enabled = true
	_flash_mat.emission = Color.WHITE * 1.4

	# Torso pivot at hip height
	torso_pivot = Node3D.new()
	torso_pivot.position = Vector3(0.0, 0.92, 0.0)
	visual_root.add_child(torso_pivot)

	# Martial-arts jacket torso
	var torso := _make_mesh(BoxMesh.new(), Vector3(0.58, 0.72, 0.44), Vector3(0.0, 0.36, 0.0), _body_mat)
	torso_pivot.add_child(torso)
	_body_meshes.append(torso)

	# Colored gi sash / vest stripes
	var vest := _make_mesh(BoxMesh.new(), Vector3(0.61, 0.22, 0.47), Vector3(0.0, 0.48, 0.0), _accent_mat)
	torso_pivot.add_child(vest)
	var belt := _make_mesh(BoxMesh.new(), Vector3(0.62, 0.12, 0.48), Vector3(0.0, 0.06, 0.0), dark_mat)
	torso_pivot.add_child(belt)

	# Head + visor + trailing headband ribbons
	head_pivot = Node3D.new()
	head_pivot.position = Vector3(0.0, 0.84, 0.0)
	torso_pivot.add_child(head_pivot)

	var head_sphere := SphereMesh.new()
	head_sphere.radius = 0.26
	head_sphere.height = 0.52
	var head := MeshInstance3D.new()
	head.mesh = head_sphere
	head.position = Vector3(0.0, 0.16, 0.0)
	head.material_override = skin_mat
	head.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	head_pivot.add_child(head)
	_body_meshes.append(head)

	# Sleek fighter visor facing +X
	var visor := _make_mesh(BoxMesh.new(), Vector3(0.14, 0.1, 0.36), Vector3(0.2, 0.19, 0.0), dark_mat)
	head_pivot.add_child(visor)

	# Glowing headband
	var band_mesh := CylinderMesh.new()
	band_mesh.top_radius = 0.275
	band_mesh.bottom_radius = 0.275
	band_mesh.height = 0.095
	var band := MeshInstance3D.new()
	band.mesh = band_mesh
	band.position = Vector3(0.0, 0.28, 0.0)
	band.material_override = _accent_mat
	head_pivot.add_child(band)

	ribbon_a = Node3D.new()
	ribbon_a.position = Vector3(-0.26, 0.27, 0.06)
	head_pivot.add_child(ribbon_a)
	ribbon_a.add_child(_make_mesh(BoxMesh.new(), Vector3(0.46, 0.06, 0.04), Vector3(-0.22, 0.0, 0.0), _accent_mat))

	ribbon_b = Node3D.new()
	ribbon_b.position = Vector3(-0.26, 0.25, -0.06)
	head_pivot.add_child(ribbon_b)
	ribbon_b.add_child(_make_mesh(BoxMesh.new(), Vector3(0.38, 0.055, 0.04), Vector3(-0.18, 0.0, 0.0), _accent_mat))

	# Left & Right Arms + Power Gloves
	left_shoulder = Node3D.new()
	left_shoulder.position = Vector3(0.0, 0.62, -0.32)
	torso_pivot.add_child(left_shoulder)
	_build_arm(left_shoulder)

	right_shoulder = Node3D.new()
	right_shoulder.position = Vector3(0.0, 0.62, 0.32)
	torso_pivot.add_child(right_shoulder)
	_build_arm(right_shoulder)

	# Left & Right Legs + Martial Arts Boots
	left_hip = Node3D.new()
	left_hip.position = Vector3(0.0, 0.9, -0.17)
	visual_root.add_child(left_hip)
	_build_leg(left_hip, dark_mat)

	right_hip = Node3D.new()
	right_hip.position = Vector3(0.0, 0.9, 0.17)
	visual_root.add_child(right_hip)
	_build_leg(right_hip, dark_mat)

	# Translucent Cyan Block Shield Dome
	var dome_mesh := SphereMesh.new()
	dome_mesh.radius = 0.85
	dome_mesh.height = 1.7
	var dome_mat := StandardMaterial3D.new()
	dome_mat.albedo_color = Color(0.0, 0.85, 1.0, 0.32)
	dome_mat.emission_enabled = true
	dome_mat.emission = Color(0.0, 0.85, 1.0) * 0.8
	dome_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dome_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	shield_dome = MeshInstance3D.new()
	shield_dome.mesh = dome_mesh
	shield_dome.position = Vector3(0.42, 1.05, 0.0)
	shield_dome.scale = Vector3(0.45, 1.0, 0.85)
	shield_dome.material_override = dome_mat
	shield_dome.visible = false
	visual_root.add_child(shield_dome)

	# Pulsing Golden Super Aura
	var aura_mesh := CylinderMesh.new()
	aura_mesh.top_radius = 0.72
	aura_mesh.bottom_radius = 0.85
	aura_mesh.height = 2.05
	var aura_mat := StandardMaterial3D.new()
	aura_mat.albedo_color = Color(1.0, 0.82, 0.2, 0.24)
	aura_mat.emission_enabled = true
	aura_mat.emission = Color(1.0, 0.76, 0.15) * 1.15
	aura_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	aura_mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	super_aura = MeshInstance3D.new()
	super_aura.mesh = aura_mesh
	super_aura.position = Vector3(0.0, 1.02, 0.0)
	super_aura.material_override = aura_mat
	super_aura.visible = false
	visual_root.add_child(super_aura)

	# Glowing Strike Arc Trail (flashes during Punch/Kick/Super active frames)
	var arc_mesh := SphereMesh.new()
	arc_mesh.radius = 0.45
	arc_mesh.height = 0.9
	_strike_mat = StandardMaterial3D.new()
	_strike_mat.albedo_color = Color(1.0, 0.88, 0.25, 0.75)
	_strike_mat.emission_enabled = true
	_strike_mat.emission = Color(1.0, 0.65, 0.1) * 1.8
	_strike_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	strike_arc = MeshInstance3D.new()
	strike_arc.mesh = arc_mesh
	strike_arc.position = Vector3(1.15, 1.25, 0.0)
	strike_arc.scale = Vector3(1.5, 0.55, 0.65)
	strike_arc.material_override = _strike_mat
	strike_arc.visible = false
	visual_root.add_child(strike_arc)

func _build_arm(parent: Node3D) -> void:
	var upper := _make_mesh(BoxMesh.new(), Vector3(0.22, 0.52, 0.22), Vector3(0.0, -0.22, 0.0), _body_mat)
	parent.add_child(upper)
	var glove_mesh := SphereMesh.new()
	glove_mesh.radius = 0.22
	glove_mesh.height = 0.44
	var glove := MeshInstance3D.new()
	glove.mesh = glove_mesh
	glove.position = Vector3(0.05, -0.54, 0.0)
	glove.material_override = _glove_mat
	glove.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	parent.add_child(glove)

func _build_leg(parent: Node3D, boot_mat: StandardMaterial3D) -> void:
	var leg := _make_mesh(BoxMesh.new(), Vector3(0.24, 0.68, 0.24), Vector3(0.0, -0.34, 0.0), _body_mat)
	parent.add_child(leg)
	var boot := _make_mesh(BoxMesh.new(), Vector3(0.38, 0.24, 0.26), Vector3(0.06, -0.76, 0.0), boot_mat)
	parent.add_child(boot)
	var trim := _make_mesh(BoxMesh.new(), Vector3(0.39, 0.08, 0.27), Vector3(0.06, -0.66, 0.0), _accent_mat)
	parent.add_child(trim)

func _make_mesh(mesh: BoxMesh, sz: Vector3, pos: Vector3, mat: Material) -> MeshInstance3D:
	mesh.size = sz
	var inst := MeshInstance3D.new()
	inst.mesh = mesh
	inst.position = pos
	inst.material_override = mat
	inst.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
	return inst

func step_fighter(dt: float, opponent: Fighter, can_act: bool) -> Dictionary:
	anim_t += dt
	var result: Dictionary = {"hit": false, "blocked": false, "damage": 0.0, "heavy": false, "super": false, "impact_pos": Vector3.ZERO}

	if flash_timer > 0.0:
		flash_timer = maxf(0.0, flash_timer - dt)
		var use_flash := flash_timer > 0.0
		for m in _body_meshes:
			m.material_override = _flash_mat if use_flash else _body_mat

	# Gravity
	if not is_on_floor():
		velocity.y -= GRAVITY * dt
	else:
		if velocity.y < 0.0:
			velocity.y = 0.0

	if state == State.KO:
		velocity.x = lerpf(velocity.x, 0.0, minf(1.0, dt * 6.0))
		move_and_slide()
		global_position.x = clampf(global_position.x, -STAGE_HALF_X, STAGE_HALF_X)
		global_position.z = 0.0
		_update_pose(dt)
		return result

	# Face opponent when neutral
	if state in [State.IDLE, State.WALK, State.BLOCK, State.JUMP] and opponent != null:
		if opponent.global_position.x > global_position.x + 0.15:
			facing = 1
		elif opponent.global_position.x < global_position.x - 0.15:
			facing = -1

	if state_timer > 0.0:
		state_timer = maxf(0.0, state_timer - dt)
		if state_timer == 0.0:
			if state in [State.PUNCH, State.KICK, State.SUPER, State.HITSTUN]:
				state = State.IDLE if is_on_floor() else State.JUMP
				hit_registered = false

	# Action transitions when neutral
	if can_act and state in [State.IDLE, State.WALK, State.JUMP, State.BLOCK]:
		if inp_super_queued and super_meter >= MAX_SUPER:
			inp_super_queued = false
			super_meter = 0.0
			state = State.SUPER
			state_timer = 0.62
			hit_registered = false
			velocity.x = float(facing) * 14.5
			velocity.y = 4.6
		elif inp_punch_queued:
			inp_punch_queued = false
			combo_step = (combo_step + 1) % 2
			state = State.PUNCH
			state_timer = 0.28
			hit_registered = false
			velocity.x = float(facing) * 2.4
		elif inp_kick_queued:
			inp_kick_queued = false
			state = State.KICK
			state_timer = 0.44
			hit_registered = false
			velocity.x = float(facing) * 3.8
		elif inp_jump_queued and is_on_floor():
			inp_jump_queued = false
			velocity.y = JUMP_VEL
			state = State.JUMP
		else:
			if inp_block and is_on_floor():
				state = State.BLOCK
				velocity.x = lerpf(velocity.x, 0.0, minf(1.0, dt * 14.0))
			else:
				velocity.x = inp_move_x * WALK_SPEED
				if is_on_floor():
					state = State.WALK if absf(inp_move_x) > 0.15 else State.IDLE
				else:
					state = State.JUMP
	else:
		# Friction during attacks / hitstun
		var damp := 7.0 if state == State.SUPER else 10.0
		velocity.x = lerpf(velocity.x, 0.0, minf(1.0, dt * damp))

	# Clear queued taps if not consumed
	inp_jump_queued = false
	inp_punch_queued = false
	inp_kick_queued = false
	inp_super_queued = false

	move_and_slide()
	global_position.x = clampf(global_position.x, -STAGE_HALF_X, STAGE_HALF_X)
	global_position.z = 0.0

	# Active Attack Hitbox Checks
	if can_act and opponent != null and opponent.state != State.KO and not hit_registered:
		var dx := (opponent.global_position.x - global_position.x) * float(facing)
		var dy := absf(opponent.global_position.y - global_position.y)

		if state == State.PUNCH and state_timer < 0.21 and state_timer > 0.07:
			if dx > -0.15 and dx < 1.95 and dy < 1.35:
				hit_registered = true
				result = _apply_hit_to(opponent, 10.0, 5.8, 1.5, 14.0, false, false)
		elif state == State.KICK and state_timer < 0.33 and state_timer > 0.12:
			if dx > -0.1 and dx < 2.35 and dy < 1.5:
				hit_registered = true
				result = _apply_hit_to(opponent, 17.0, 10.2, 4.2, 20.0, true, false)
		elif state == State.SUPER and state_timer < 0.52 and state_timer > 0.14:
			if dx > -0.25 and dx < 2.65 and dy < 1.95:
				hit_registered = true
				result = _apply_hit_to(opponent, 30.0, 14.8, 7.0, 0.0, true, true)

	_update_pose(dt)
	return result

func _apply_hit_to(
	target: Fighter,
	base_dmg: float,
	kb_x: float,
	kb_y: float,
	super_gain: float,
	is_heavy: bool,
	is_super: bool,
) -> Dictionary:
	var blocked := target.state == State.BLOCK and target.facing != facing
	var final_dmg := base_dmg * (0.22 if blocked else 1.0)
	target.hp = maxf(0.0, target.hp - final_dmg)
	damage_dealt += final_dmg

	super_meter = minf(MAX_SUPER, super_meter + super_gain)
	target.super_meter = minf(MAX_SUPER, target.super_meter + (11.0 if blocked else 13.0))

	if blocked:
		target.velocity.x = float(facing) * kb_x * 0.52
	else:
		target.velocity.x = float(facing) * kb_x
		target.velocity.y = kb_y
		target.flash_timer = 0.13
		if target.hp <= 0.0:
			target.state = State.KO
			target.state_timer = 2.5
			target.velocity.x = float(facing) * 11.5
			target.velocity.y = 7.5
		else:
			target.state = State.HITSTUN
			target.state_timer = 0.34 if is_heavy else 0.22
			target.hit_registered = false

	var impact := (global_position + target.global_position) * 0.5 + Vector3(0.0, 1.25, 0.0)
	return {
		"hit": true,
		"blocked": blocked,
		"damage": final_dmg,
		"heavy": is_heavy,
		"super": is_super,
		"impact_pos": impact,
	}

func _update_pose(dt: float) -> void:
	if visual_root == null:
		return

	var target_yaw := 0.0 if facing == 1 else PI
	visual_root.rotation.y = lerp_angle(visual_root.rotation.y, target_yaw, minf(1.0, dt * 18.0))

	# Headband ribbon flutter
	ribbon_a.rotation.z = 0.25 + sin(anim_t * 9.0) * 0.28
	ribbon_b.rotation.z = -0.1 + cos(anim_t * 10.5) * 0.32

	shield_dome.visible = (state == State.BLOCK)
	super_aura.visible = (super_meter >= MAX_SUPER or state == State.SUPER) and state != State.KO
	if super_aura.visible:
		var pulse := 1.0 + sin(anim_t * 12.0) * 0.09
		super_aura.scale = Vector3(pulse, 1.0, pulse)

	# Reset strike arc visibility
	strike_arc.visible = false

	var bob := sin(anim_t * 6.0) * 0.045
	var t_rot_z := 0.0
	var t_rot_y := 0.0
	var ls_z := 0.55
	var rs_z := 0.72
	var lh_z := 0.0
	var rh_z := 0.0
	var v_rot_z := 0.0
	var v_pos_y := 0.0

	match state:
		State.IDLE:
			v_pos_y = bob
			ls_z = 0.65 + sin(anim_t * 6.0) * 0.1
			rs_z = 0.85 - sin(anim_t * 6.0) * 0.1
		State.WALK:
			var stride := sin(anim_t * 15.0)
			t_rot_z = -0.14
			lh_z = stride * 0.68
			rh_z = -stride * 0.68
			ls_z = 0.5 - stride * 0.5
			rs_z = 0.5 + stride * 0.5
			v_pos_y = absf(stride) * 0.07
		State.JUMP:
			t_rot_z = -0.12
			lh_z = 0.55
			rh_z = -0.35
			ls_z = 1.25
			rs_z = 1.1
		State.BLOCK:
			t_rot_z = 0.12
			ls_z = 1.45
			rs_z = 1.45
			lh_z = 0.22
			rh_z = -0.22
		State.PUNCH:
			t_rot_y = -0.45 if combo_step == 0 else 0.45
			t_rot_z = -0.22
			if combo_step == 0:
				rs_z = 1.65
				ls_z = -0.35
			else:
				ls_z = 1.65
				rs_z = -0.35
			if state_timer < 0.21 and state_timer > 0.06:
				strike_arc.visible = true
				strike_arc.position = Vector3(1.15, 1.32, 0.0)
				strike_arc.scale = Vector3(1.3, 0.42, 0.45)
				_strike_mat.albedo_color = Color(1.0, 0.75, 0.15, 0.78)
				_strike_mat.emission = Color(1.0, 0.55, 0.05) * 1.9
		State.KICK:
			t_rot_z = 0.36
			t_rot_y = 0.35
			rh_z = 1.62
			lh_z = -0.28
			ls_z = -0.45
			rs_z = 0.35
			if state_timer < 0.33 and state_timer > 0.11:
				strike_arc.visible = true
				strike_arc.position = Vector3(1.35, 1.05, 0.0)
				strike_arc.scale = Vector3(1.65, 0.55, 0.55)
				_strike_mat.albedo_color = Color(0.0, 0.86, 1.0, 0.8)
				_strike_mat.emission = Color(0.0, 0.75, 1.0) * 2.0
		State.SUPER:
			t_rot_z = -0.38
			t_rot_y = sin(anim_t * 28.0) * 0.45
			rs_z = 1.95
			ls_z = 1.65
			rh_z = -0.55
			lh_z = 0.55
			if state_timer < 0.54 and state_timer > 0.1:
				strike_arc.visible = true
				strike_arc.position = Vector3(1.45, 1.38, 0.0)
				strike_arc.scale = Vector3(2.2, 1.15, 1.05)
				_strike_mat.albedo_color = Color(1.0, 0.92, 0.25, 0.88)
				_strike_mat.emission = Color(1.0, 0.8, 0.1) * 2.8
		State.HITSTUN:
			t_rot_z = 0.48
			ls_z = -0.6
			rs_z = -0.4
		State.KO:
			v_rot_z = 1.52
			v_pos_y = 0.28
			ls_z = -0.8
			rs_z = 0.6

	var k := minf(1.0, dt * 20.0)
	visual_root.rotation.z = lerpf(visual_root.rotation.z, v_rot_z, minf(1.0, dt * 8.0))
	visual_root.position.y = lerpf(visual_root.position.y, v_pos_y, k)
	torso_pivot.rotation.z = lerpf(torso_pivot.rotation.z, t_rot_z, k)
	torso_pivot.rotation.y = lerpf(torso_pivot.rotation.y, t_rot_y, k)
	left_shoulder.rotation.z = lerpf(left_shoulder.rotation.z, ls_z, k)
	right_shoulder.rotation.z = lerpf(right_shoulder.rotation.z, rs_z, k)
	left_hip.rotation.z = lerpf(left_hip.rotation.z, lh_z, k)
	right_hip.rotation.z = lerpf(right_hip.rotation.z, rh_z, k)

func state_name_str() -> String:
	match state:
		State.IDLE: return "idle"
		State.WALK: return "walk"
		State.JUMP: return "jump"
		State.PUNCH: return "punch"
		State.KICK: return "kick"
		State.BLOCK: return "block"
		State.SUPER: return "super"
		State.HITSTUN: return "hitstun"
		State.KO: return "ko"
	return "idle"

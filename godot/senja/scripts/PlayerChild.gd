class_name PlayerChild
extends CharacterBody2D

signal died(reason: String)

const GRAVITY := 1080.0
const WALK_SPEED := 228.0
const CROUCH_SPEED := 105.0
const JUMP_VEL := -475.0
const MAX_BREATH := 6.0

# External Phone + Local Keyboard Input State
var phone_move_x: float = 0.0
var phone_jump_held: bool = false
var phone_jump_pressed: bool = false
var phone_crouch: bool = false
var phone_interact: bool = false
var phone_pelita_toggle: bool = false

# Physics & Gameplay Flags
var facing: float = 1.0
var gravity_dir: float = 1.0 # +1 normal, -1 flipped (Act 5)
var is_crouching: bool = false
var is_hiding: bool = false
var in_hide_zone: bool = false
var in_mud: bool = false
var in_water: bool = false
var submerged: bool = false
var breath_left: float = MAX_BREATH
var wind_force_x: float = 0.0
var conveyor_vel_x: float = 0.0
var current_surface: String = "mud"
var interact_hint: String = ""
var is_dead: bool = false

# Carried / Dropped Pelita Lantern
var pelita: PelitaLantern = null
var pelita_carried: bool = true

# Interactive Mounts (Crate / Sampan / Chain / Railcart)
var grabbed_body: RigidBody2D = null
var mounted_sampan: RigidBody2D = null
var mounted_chain_anchor: Node2D = null
var chain_angle: float = 0.0
var chain_ang_vel: float = 0.0
var mounted_railcart: Node2D = null

# Shadow Clone Recorder (Act 5 — 3-second delayed history!)
var history_ring: Array[Dictionary] = []

var _coyote: float = 0.0
var _jump_buf: float = 0.0
var _walk_t: float = 0.0
var _step_t: float = 0.0
var _was_in_water: bool = false

# Procedural Articulated Silhouette Nodes (Tattered Baju & Sarung + Glowing White Eyes)
var visual_root: Node2D
var head_poly: Polygon2D
var eye_l: Polygon2D
var eye_r: Polygon2D
var torso_poly: Polygon2D
var sarung_poly: Polygon2D
var arm_f: Line2D
var arm_b: Line2D
var leg_f: Line2D
var leg_b: Line2D
var bubbles: GPUParticles2D
var stand_shape: CollisionShape2D

func _ready() -> void:
	collision_layer = 2
	collision_mask = 1 | 4

	stand_shape = CollisionShape2D.new()
	var cap := CapsuleShape2D.new()
	cap.radius = 12.0
	cap.height = 46.0
	stand_shape.shape = cap
	stand_shape.position = Vector2(0, -25)
	add_child(stand_shape)

	_build_child_silhouette()
	_build_bubbles()

func _build_child_silhouette() -> void:
	visual_root = Node2D.new()
	add_child(visual_root)

	var black := Color(0.02, 0.02, 0.02, 1.0)
	var cloth := Color(0.06, 0.06, 0.06, 1.0)

	# Back arm & leg
	arm_b = _make_limb(black, 5.0)
	leg_b = _make_limb(black, 5.5)
	visual_root.add_child(arm_b)
	visual_root.add_child(leg_b)

	# Tattered sarung skirt silhouette
	sarung_poly = Polygon2D.new()
	sarung_poly.color = cloth
	sarung_poly.polygon = PackedVector2Array([
		Vector2(-9, -24), Vector2(9, -24), Vector2(13, -7),
		Vector2(6, -10), Vector2(1, -6), Vector2(-6, -10), Vector2(-12, -7)
	])
	visual_root.add_child(sarung_poly)

	# Tattered baju tunic
	torso_poly = Polygon2D.new()
	torso_poly.color = black
	torso_poly.polygon = PackedVector2Array([
		Vector2(-8, -42), Vector2(8, -42), Vector2(11, -22), Vector2(-10, -22)
	])
	visual_root.add_child(torso_poly)

	# Front leg & arm (pelita-carrying arm)
	leg_f = _make_limb(black, 5.5)
	arm_f = _make_limb(black, 5.0)
	visual_root.add_child(leg_f)
	visual_root.add_child(arm_f)

	# Tousled child hair & head silhouette
	head_poly = Polygon2D.new()
	head_poly.color = black
	head_poly.position = Vector2(0, -50)
	head_poly.polygon = PackedVector2Array([
		Vector2(-10, 4), Vector2(-12, -3), Vector2(-11, -11), Vector2(-5, -14),
		Vector2(0, -16), Vector2(6, -14), Vector2(12, -10), Vector2(11, -2),
		Vector2(9, 6), Vector2(2, 9), Vector2(-6, 8)
	])
	visual_root.add_child(head_poly)

	# Iconic Limbo Glowing White Eyes (shrink diegetically when diving underwater!)
	eye_l = Polygon2D.new()
	eye_l.color = Color(0.90, 0.90, 0.90, 1.0)
	eye_l.light_mask = 0
	eye_l.position = Vector2(5.5, -2.0)
	eye_l.polygon = _circle_pts(2.4, 8)
	head_poly.add_child(eye_l)

	eye_r = Polygon2D.new()
	eye_r.color = Color(0.90, 0.90, 0.90, 1.0)
	eye_r.light_mask = 0
	eye_r.position = Vector2(1.2, -1.6)
	eye_r.polygon = _circle_pts(1.9, 8)
	head_poly.add_child(eye_r)

func _make_limb(col: Color, w: float) -> Line2D:
	var l := Line2D.new()
	l.width = w
	l.default_color = col
	l.begin_cap_mode = Line2D.LINE_CAP_ROUND
	l.end_cap_mode = Line2D.LINE_CAP_ROUND
	l.points = PackedVector2Array([Vector2.ZERO, Vector2(0, 14)])
	return l

func _circle_pts(r: float, segs: int) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in range(segs):
		var a := float(i) / float(segs) * TAU
		pts.append(Vector2(cos(a) * r, sin(a) * r))
	return pts

func _build_bubbles() -> void:
	bubbles = GPUParticles2D.new()
	bubbles.position = Vector2(6, -48)
	bubbles.amount = 14
	bubbles.lifetime = 1.2
	bubbles.emitting = false
	var pm := ParticleProcessMaterial.new()
	pm.direction = Vector3(0, -1, 0)
	pm.spread = 22.0
	pm.initial_velocity_min = 24.0
	pm.initial_velocity_max = 52.0
	pm.gravity = Vector3(0, -28, 0)
	pm.scale_min = 1.5
	pm.scale_max = 3.5
	pm.color = Color(0.85, 0.85, 0.85, 0.72)
	bubbles.process_material = pm
	add_child(bubbles)

func attach_pelita(p: PelitaLantern) -> void:
	pelita = p
	pelita_carried = true

func apply_phone_input(inp: Dictionary) -> void:
	AudioEngine.unlock_audio()
	phone_move_x = clampf(float(inp.get("moveX", 0.0)), -1.0, 1.0)
	if bool(inp.get("jumpPressed", false)):
		phone_jump_pressed = true
	phone_jump_held = bool(inp.get("jump", false))
	phone_crouch = bool(inp.get("crouch", false))
	phone_interact = bool(inp.get("interact", false))
	if bool(inp.get("pelitaToggle", false)):
		phone_pelita_toggle = true

func reset_at(pos: Vector2) -> void:
	is_dead = false
	position = pos
	velocity = Vector2.ZERO
	gravity_dir = 1.0
	breath_left = MAX_BREATH
	submerged = false
	in_water = false
	grabbed_body = null
	mounted_sampan = null
	mounted_chain_anchor = null
	mounted_railcart = null
	pelita_carried = true
	is_hiding = false
	AudioEngine.set_underwater(false)
	visual_root.rotation = 0.0
	visual_root.scale.y = 1.0
	modulate = Color(1, 1, 1, 1)

func kill(reason: String) -> void:
	if is_dead:
		return
	is_dead = true
	AudioEngine.play_sfx("death", 0.04)
	AudioEngine.set_underwater(false)
	velocity = Vector2(-facing * 90.0, -140.0 * gravity_dir)
	died.emit(reason)

func _physics_process(delta: float) -> void:
	if is_dead:
		visual_root.rotation = lerpf(visual_root.rotation, -facing * 1.45, delta * 8.0)
		return

	# Merge Phone + Optional Host Keyboard Input seamlessly
	var move_x := phone_move_x
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT):
		move_x = -1.0
	elif Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT):
		move_x = 1.0

	var crouch_held := phone_crouch or Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)
	var interact_held := phone_interact or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_SHIFT)

	var jump_trig := phone_jump_pressed
	phone_jump_pressed = false
	if Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_SPACE) or Input.is_key_pressed(KEY_UP):
		if not _was_kbd_jump:
			jump_trig = true
		_was_kbd_jump = true
	else:
		_was_kbd_jump = false

	var pelita_trig := phone_pelita_toggle
	phone_pelita_toggle = false
	if Input.is_key_pressed(KEY_F):
		if not _was_kbd_f:
			pelita_trig = true
		_was_kbd_f = true
	else:
		_was_kbd_f = false

	if absf(move_x) > 0.08:
		AudioEngine.unlock_audio()
	if jump_trig or interact_held or pelita_trig:
		AudioEngine.unlock_audio()

	if pelita_trig and pelita != null:
		_toggle_pelita()

	# Underwater Breath Mechanic (Act 2 — 6s limit, shrinking glowing eyes + bubbles)
	AudioEngine.set_underwater(submerged)
	bubbles.emitting = submerged
	if submerged:
		breath_left = maxf(0.0, breath_left - delta)
		if breath_left <= 0.0:
			kill("Drowned beneath the mangrove roots")
			return
	else:
		breath_left = minf(MAX_BREATH, breath_left + delta * 2.5)

	if in_water and not _was_in_water:
		AudioEngine.play_sfx("step_water")
	_was_in_water = in_water

	# Swinging Iron Chain Mode (Act 3)
	if mounted_chain_anchor != null:
		_tick_chain_swing(delta, move_x, jump_trig)
		_update_visuals(delta, move_x)
		_record_history()
		return

	# Runaway Railcart Mode (Act 4)
	if mounted_railcart != null:
		is_crouching = crouch_held
		if jump_trig:
			mounted_railcart.call("request_jump")
		mounted_railcart.call("set_ducking", is_crouching)
		global_position = mounted_railcart.global_position + Vector2(0, -14)
		_update_visuals(delta, 1.0)
		_record_history()
		return

	# Sampan Poling Mode (Act 2)
	if mounted_sampan != null:
		if interact_held and absf(move_x) > 0.1:
			mounted_sampan.apply_central_force(Vector2(move_x * 620.0, 0.0))
			_step_t += delta
			if _step_t >= 0.45:
				_step_t = 0.0
				AudioEngine.play_sfx("step_water")

	# Normal Platforming & Swimming Physics
	is_crouching = crouch_held and not submerged
	is_hiding = is_crouching and in_hide_zone

	if absf(move_x) > 0.12 and grabbed_body == null:
		facing = 1.0 if move_x > 0.0 else -1.0

	var max_spd := CROUCH_SPEED if (is_crouching or grabbed_body != null) else WALK_SPEED
	if in_mud:
		max_spd *= 0.55
	if in_water:
		max_spd *= 0.72

	var target_vx := move_x * max_spd + wind_force_x + conveyor_vel_x
	velocity.x = lerpf(velocity.x, target_vx, clampf(delta * 14.0, 0.0, 1.0))

	if in_water:
		# Buoyant water & dive control (Crouch dives down, Jump swims up)
		var swim_y := 130.0 if crouch_held else (-165.0 if (jump_trig or phone_jump_held or Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_SPACE)) else -25.0)
		velocity.y = lerpf(velocity.y, swim_y, clampf(delta * 6.0, 0.0, 1.0))
	else:
		velocity.y += GRAVITY * gravity_dir * delta
		velocity.y = clampf(velocity.y, -780.0, 780.0)

		var on_ground := is_on_floor() if gravity_dir > 0.0 else is_on_ceiling()
		if on_ground:
			_coyote = 0.13
		else:
			_coyote = maxf(0.0, _coyote - delta)

		if jump_trig:
			_jump_buf = 0.13
		else:
			_jump_buf = maxf(0.0, _jump_buf - delta)

		if _jump_buf > 0.0 and _coyote > 0.0 and grabbed_body == null:
			velocity.y = JUMP_VEL * gravity_dir
			_coyote = 0.0
			_jump_buf = 0.0
			AudioEngine.play_sfx("step_" + current_surface)

	up_direction = Vector2(0, -gravity_dir)
	move_and_slide()

	# Detect ground surface & push crates gently
	current_surface = "water" if in_water else "mud"
	for i in range(get_slide_collision_count()):
		var col := get_slide_collision(i)
		var collider := col.get_collider()
		if collider is Node and collider.has_meta("surface"):
			current_surface = str(collider.get_meta("surface"))
		if collider is RigidBody2D and absf(col.get_normal().x) > 0.65:
			(collider as RigidBody2D).apply_central_impulse(Vector2(-col.get_normal().x * 28.0, 0.0))

	# Drag grabbed crate while holding Interact
	if grabbed_body != null:
		if not interact_held or global_position.distance_to(grabbed_body.global_position) > 95.0:
			grabbed_body = null
		else:
			var desired_x := global_position.x + facing * 38.0
			grabbed_body.linear_velocity.x = (desired_x - grabbed_body.global_position.x) * 7.5

	# Surface-matched footsteps
	var on_g := is_on_floor() if gravity_dir > 0.0 else is_on_ceiling()
	if on_g and absf(velocity.x) > 45.0:
		_step_t += delta
		var step_int := 0.44 if is_crouching else 0.30
		if _step_t >= step_int:
			_step_t = 0.0
			AudioEngine.play_sfx("step_" + current_surface)

	_update_visuals(delta, move_x)
	_record_history()

var _was_kbd_jump: bool = false
var _was_kbd_f: bool = false

func _toggle_pelita() -> void:
	if pelita == null:
		return
	if pelita_carried:
		pelita_carried = false
		pelita.is_carried = false
		pelita.global_position = global_position + Vector2(facing * 18.0, -10.0)
		AudioEngine.play_sfx("step_wood")
	elif global_position.distance_to(pelita.global_position) < 92.0:
		pelita_carried = true
		pelita.is_carried = true
		AudioEngine.play_sfx("step_wood")

func _tick_chain_swing(delta: float, move_x: float, jump_trig: bool) -> void:
	var length := 155.0
	chain_ang_vel += (-sin(chain_angle) * 7.2 + move_x * 4.5) * delta
	chain_ang_vel *= 0.988
	chain_angle = clampf(chain_angle + chain_ang_vel * delta, -1.15, 1.15)
	global_position = mounted_chain_anchor.global_position + Vector2(sin(chain_angle) * length, cos(chain_angle) * length + 18.0)
	if jump_trig:
		velocity = Vector2(cos(chain_angle) * chain_ang_vel * 240.0 + move_x * 160.0, -420.0)
		mounted_chain_anchor = null
		AudioEngine.play_sfx("step_iron")

func _update_visuals(delta: float, move_x: float) -> void:
	visual_root.scale.x = facing
	visual_root.scale.y = gravity_dir
	var crouch_y := 11.0 if is_crouching else 0.0

	if absf(velocity.x) > 25.0 and not is_dead:
		_walk_t += delta * (9.5 if not is_crouching else 6.0)
	else:
		_walk_t = lerpf(_walk_t, 0.0, delta * 8.0)

	var stride := sin(_walk_t) * (10.0 if not is_crouching else 5.0)
	torso_poly.position.y = crouch_y
	sarung_poly.position.y = crouch_y
	head_poly.position = Vector2(2.0 if is_crouching else 0.0, -50.0 + crouch_y + absf(sin(_walk_t)) * -1.8)

	leg_f.points = PackedVector2Array([Vector2(0, -14 + crouch_y), Vector2(stride, 0)])
	leg_b.points = PackedVector2Array([Vector2(0, -14 + crouch_y), Vector2(-stride, 0)])
	var arm_reach := 16.0 if pelita_carried else (13.0 if grabbed_body != null else -stride * 0.65)
	arm_f.points = PackedVector2Array([Vector2(2, -37 + crouch_y), Vector2(arm_reach, -24 + crouch_y)])
	arm_b.points = PackedVector2Array([Vector2(-2, -37 + crouch_y), Vector2(-stride * 0.7, -23 + crouch_y)])

	# Diegetic Breath Meter: Glowing white eyes shrink as underwater air depletes!
	var breath_sc := clampf(breath_left / MAX_BREATH, 0.18, 1.0)
	eye_l.scale = Vector2(breath_sc, breath_sc)
	eye_r.scale = Vector2(breath_sc, breath_sc)
	eye_l.modulate.a = 0.35 if is_hiding else 1.0
	eye_r.modulate.a = 0.35 if is_hiding else 1.0

	# Position carried pelita smoothly in the Child's extended hand
	if pelita != null:
		pelita.set_hidden_mode(is_hiding and pelita_carried)
		if pelita_carried:
			var hand_local := Vector2(facing * 20.0, (-22.0 + crouch_y) * gravity_dir)
			pelita.global_position = global_position + hand_local

func _record_history() -> void:
	history_ring.append({"pos": global_position, "facing": facing, "crouch": is_crouching})
	if history_ring.size() > 190:
		history_ring.pop_front()

func get_delayed_pose(frames_ago: int = 165) -> Dictionary:
	if history_ring.size() == 0:
		return {"pos": global_position, "facing": facing, "crouch": false}
	var idx := maxi(0, history_ring.size() - 1 - frames_ago)
	return history_ring[idx]

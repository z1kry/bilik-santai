extends Node2D

signal act_completed(next_act: int)
signal player_died(reason: String)

const LEVEL_WIDTH := 4400.0
const FLOOR_Y := 540.0
const CEIL_Y := 170.0

var player: PlayerChild
var pelita: PelitaLantern
var cam: Camera2D
var checkpoint_pos: Vector2 = Vector2(120.0, FLOOR_Y - 12.0)
var respawn_timer: float = -1.0

# 1. Gravity-Flip Portals
var flip_portals: Array[Vector2] = [Vector2(760.0, FLOOR_Y - 58.0), Vector2(1380.0, CEIL_Y + 58.0)]
var flip_cd: float = 0.0

# 2. Delayed 3-Second Shadow Clone & Pressure Plate Gate
var clone_mirror_pos: Vector2 = Vector2(1680.0, FLOOR_Y - 46.0)
var clone_active: bool = false
var clone_node: Node2D
var plate_pos: Vector2 = Vector2(1980.0, FLOOR_Y - 6.0)
var gate_wall: StaticBody2D
var gate_open_t: float = 0.0

# 3. Final Encounter — The Dalang (Ornate Wayang Kulit Puppet Master + 3 Shadow Threads!)
var dalang_root: Node2D
var dalang_hand_l: Node2D
var dalang_hand_r: Node2D
var tilt_platform: StaticBody2D
var conduits: Array[Dictionary] = [] # 3 Light Conduits to sever The Dalang's 3 Shadow Threads!
var threads_severed: int = 0
var sibling_pos: Vector2 = Vector2(4080.0, FLOOR_Y - 12.0)
var sibling_node: Node2D
var _t: float = 0.0
var _done: bool = false

func get_player() -> PlayerChild:
	return player

func _ready() -> void:
	_build_wayang_stage()
	_build_shadow_puzzles_and_dalang()
	_spawn_player()

func _build_wayang_stage() -> void:
	# Luminous backlit Wayang Kulit cotton screen sky
	Silhouettes.add_backlit_sky(self, LEVEL_WIDTH, 0.24, 0.72, 0.34)
	Silhouettes.add_fog_layer(self, 0.32, 120.0, LEVEL_WIDTH, 520.0, 0.02, 0.32, 0.74, -22)

	# Floating white spirit embers
	var embers := GPUParticles2D.new()
	embers.position = Vector2(2200, 620)
	embers.amount = 65
	embers.lifetime = 4.2
	embers.z_index = 14
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(2200, 40, 0)
	pm.direction = Vector3(0, -1, 0)
	pm.spread = 28.0
	pm.initial_velocity_min = 24.0
	pm.initial_velocity_max = 65.0
	pm.gravity = Vector3(0, -14, 0)
	pm.scale_min = 1.8
	pm.scale_max = 4.2
	pm.color = Color(0.88, 0.88, 0.88, 0.78)
	embers.process_material = pm
	add_child(embers)

	# Ornate pure-black foreground Wayang Kulit filigree borders (light_mask = 0)
	var p3 := Silhouettes.make_parallax(self, Vector2(1.24, 1.0), 30)
	for x in range(0, int(LEVEL_WIDTH), 780):
		Silhouettes.add_wayang_filigree(p3, Vector2(float(x), 140.0), false)
		Silhouettes.add_wayang_filigree(p3, Vector2(float(x) + 460.0, 640.0), true)

func _build_shadow_puzzles_and_dalang() -> void:
	# Starting Wayang floor + Gravity-Flip ceiling corridor
	Silhouettes.add_solid_platform(self, Rect2(-120, FLOOR_Y, 1020, 220), 0.03, "wood", true)
	Silhouettes.add_solid_platform(self, Rect2(660, CEIL_Y - 120, 880, 120), 0.03, "wood", true)
	# Shadow Clone Puzzle courtyard
	Silhouettes.add_solid_platform(self, Rect2(1280, FLOOR_Y, 1300, 220), 0.03, "wood", true)
	# Crumbling branch bridge & Dalang Boss Stage leading to Younger Sibling!
	tilt_platform = Silhouettes.add_solid_platform(self, Rect2(2640, FLOOR_Y - 24, 240, 22), 0.06, "wood", true)
	Silhouettes.add_solid_platform(self, Rect2(2950, FLOOR_Y, 1450, 220), 0.03, "wood", true)

	# 1. Backlit Gravity-Flip Portals
	for pp in flip_portals:
		var ring := Line2D.new()
		ring.position = pp
		ring.width = 4.0
		ring.default_color = Color(0.88, 0.88, 0.88, 0.92)
		var pts := PackedVector2Array()
		for i in range(21):
			var a := float(i) / 20.0 * TAU
			pts.append(Vector2(cos(a) * 22.0, sin(a) * 44.0))
		ring.points = pts
		add_child(ring)

	# 2. Shadow Clone Mirror & Distant Pressure Plate Gate
	var mirror := Polygon2D.new()
	mirror.position = clone_mirror_pos
	mirror.color = Color(0.84, 0.84, 0.84, 0.42)
	mirror.polygon = PackedVector2Array([Vector2(-16, -42), Vector2(16, -42), Vector2(16, 42), Vector2(-16, 42)])
	add_child(mirror)

	clone_node = Node2D.new()
	clone_node.visible = false
	var cbody := Polygon2D.new()
	cbody.color = Color(0.82, 0.82, 0.82, 0.55)
	cbody.polygon = PackedVector2Array([Vector2(-10, -48), Vector2(10, -48), Vector2(12, 0), Vector2(-12, 0)])
	clone_node.add_child(cbody)
	add_child(clone_node)

	var plate := Polygon2D.new()
	plate.position = plate_pos
	plate.color = Color(0.75, 0.75, 0.75, 0.95)
	plate.polygon = PackedVector2Array([Vector2(-32, 0), Vector2(32, 0), Vector2(28, 8), Vector2(-28, 8)])
	add_child(plate)

	gate_wall = Silhouettes.add_solid_platform(self, Rect2(2360, FLOOR_Y - 140, 28, 140), 0.08, "iron", true)

	# 3. Towering Ornate Wayang Kulit DALANG Puppet Master + Giant Hands + 3 Shadow Threads!
	dalang_root = Node2D.new()
	dalang_root.position = Vector2(3460.0, FLOOR_Y - 95.0)
	dalang_root.z_index = -6

	# Ornate Crowned Dalang Head & Torso Silhouette (matches Act 5 concept!)
	var d_body := Polygon2D.new()
	d_body.color = Color(0.08, 0.08, 0.08, 0.92)
	d_body.polygon = PackedVector2Array([
		Vector2(-95, 95), Vector2(-68, -60), Vector2(-36, -120),
		Vector2(-72, -165), Vector2(-18, -210), Vector2(-24, -295), Vector2(28, -320),
		Vector2(62, -255), Vector2(32, -190), Vector2(78, -145), Vector2(46, -80),
		Vector2(105, 95)
	])
	dalang_root.add_child(d_body)

	var d_eye := Polygon2D.new()
	d_eye.color = Color(0.90, 0.90, 0.90, 1.0)
	d_eye.light_mask = 0
	d_eye.position = Vector2(-18, -172)
	d_eye.polygon = PackedVector2Array([Vector2(-8, -3), Vector2(8, -5), Vector2(6, 4), Vector2(-6, 3)])
	dalang_root.add_child(d_eye)

	# Two giant clawed Wayang hands reaching down
	dalang_hand_l = _make_dalang_hand(-210.0)
	dalang_hand_r = _make_dalang_hand(210.0)
	dalang_root.add_child(dalang_hand_l)
	dalang_root.add_child(dalang_hand_r)
	add_child(dalang_root)

	# 3 Spirit Light Conduits: hold or drop Pelita on each to burn & sever The Dalang's 3 Shadow Threads!
	var conduit_xs := [3090.0, 3440.0, 3770.0]
	for cx in conduit_xs:
		var cpos := Vector2(cx, FLOOR_Y - 14.0)
		var ring := Polygon2D.new()
		ring.position = cpos
		ring.color = Color(0.84, 0.84, 0.84, 0.65)
		ring.polygon = PackedVector2Array([Vector2(-24, 0), Vector2(24, 0), Vector2(18, 12), Vector2(-18, 12)])
		add_child(ring)

		var thread := Line2D.new()
		thread.width = 4.5
		thread.default_color = Color(0.06, 0.06, 0.06, 0.92)
		thread.points = PackedVector2Array([Vector2(3460, FLOOR_Y - 220), cpos])
		add_child(thread)

		conduits.append({"pos": cpos, "ring": ring, "thread": thread, "severed": false, "charge": 0.0})

	# Missing Younger Sibling silhouette awaiting across the branch bridge!
	sibling_node = Node2D.new()
	sibling_node.position = sibling_pos
	var sb := Polygon2D.new()
	sb.color = Color(0.14, 0.14, 0.14, 1.0)
	sb.polygon = PackedVector2Array([
		Vector2(-7, -38), Vector2(7, -38), Vector2(10, -4), Vector2(-10, -4)
	])
	sibling_node.add_child(sb)
	var sh := Polygon2D.new()
	sh.color = Color(0.14, 0.14, 0.14, 1.0)
	sh.position = Vector2(0, -46)
	sh.polygon = PackedVector2Array([Vector2(-8, 6), Vector2(-9, -8), Vector2(0, -12), Vector2(9, -8), Vector2(8, 6)])
	sibling_node.add_child(sh)
	var seye := Polygon2D.new()
	seye.color = Color(0.90, 0.90, 0.90, 1.0)
	seye.light_mask = 0
	seye.position = Vector2(-4, -47)
	seye.polygon = PackedVector2Array([Vector2(-2, -2), Vector2(2, -2), Vector2(2, 2), Vector2(-2, 2)])
	sibling_node.add_child(seye)
	add_child(sibling_node)

func _make_dalang_hand(ox: float) -> Node2D:
	var h := Node2D.new()
	h.position = Vector2(ox, -110.0)
	var palm := Polygon2D.new()
	palm.color = Color(0.06, 0.06, 0.06, 0.94)
	palm.polygon = PackedVector2Array([
		Vector2(-28, -20), Vector2(28, -20), Vector2(44, 24), Vector2(18, 12),
		Vector2(14, 42), Vector2(0, 14), Vector2(-14, 44), Vector2(-22, 12), Vector2(-42, 26)
	])
	h.add_child(palm)
	return h

func _spawn_player() -> void:
	player = load("res://scenes/PlayerChild.tscn").instantiate()
	player.position = checkpoint_pos
	player.died.connect(_on_player_died)
	add_child(player)

	pelita = load("res://scenes/PelitaLantern.tscn").instantiate()
	add_child(pelita)
	player.attach_pelita(pelita)

	cam = Camera2D.new()
	cam.position_smoothing_enabled = true
	cam.position_smoothing_speed = 5.5
	cam.limit_left = -80
	cam.limit_right = int(LEVEL_WIDTH)
	cam.limit_top = -120
	cam.limit_bottom = 760
	player.add_child(cam)
	cam.make_current()

func _on_player_died(reason: String) -> void:
	respawn_timer = 1.45
	player_died.emit(reason)

func _physics_process(delta: float) -> void:
	if _done:
		return
	_t += delta
	if respawn_timer > 0.0:
		respawn_timer -= delta
		if respawn_timer <= 0.0:
			player.reset_at(checkpoint_pos)
		return

	# Checkpoints
	if player.position.x > 1440.0 and checkpoint_pos.x < 1440.0:
		checkpoint_pos = Vector2(1480.0, FLOOR_Y - 14.0)
	elif player.position.x > 2960.0 and checkpoint_pos.x < 2960.0:
		checkpoint_pos = Vector2(2990.0, FLOOR_Y - 14.0)

	if player.position.y > 760.0 or player.position.y < -180.0:
		player.kill("Lost in the Wayang Kulit void")
		return

	# 1. Gravity-Flip Portals
	flip_cd = maxf(0.0, flip_cd - delta)
	if flip_cd <= 0.0:
		for pp in flip_portals:
			if player.global_position.distance_to(pp) < 42.0:
				player.gravity_dir *= -1.0
				player.velocity.y = 0.0
				flip_cd = 1.1
				AudioEngine.play_sfx("thread_sever")
				break

	# 2. Delayed 3-Second Shadow Clone & Pressure Plate Gate
	if not clone_active and player.global_position.distance_to(clone_mirror_pos) < 46.0:
		clone_active = true
		clone_node.visible = true
		AudioEngine.play_sfx("torch_pass")

	var plate_pressed := player.global_position.distance_to(plate_pos) < 48.0
	if clone_active:
		var pose := player.get_delayed_pose(155)
		clone_node.global_position = pose["pos"]
		if clone_node.global_position.distance_to(plate_pos) < 52.0:
			plate_pressed = true

	gate_open_t = move_toward(gate_open_t, 1.0 if plate_pressed else 0.0, delta * 1.4)
	gate_wall.position.y = lerpf(FLOOR_Y - 70.0, FLOOR_Y - 220.0, gate_open_t)

	# 3. The Dalang Boss Encounter (Tilting Platform + 3 Shadow Threads)
	tilt_platform.rotation = sin(_t * 1.35) * 0.14
	dalang_hand_l.position.y = -105.0 + sin(_t * 1.8) * 32.0
	dalang_hand_r.position.y = -105.0 + cos(_t * 1.6) * 32.0

	var hint := ""
	if player.position.x > 1600.0 and player.position.x < 2450.0:
		hint = "Let your 3s Shadow Clone hold the plate while you pass the gate!"
	elif player.position.x > 2900.0 and threads_severed < 3:
		hint = "Shine your Pelita on the glowing circles to sever The Dalang's threads (%d/3)" % threads_severed
		AudioEngine.set_threat_proximity(0.85)
	elif threads_severed >= 3:
		hint = "All threads severed! Walk forward to your younger sibling..."
		AudioEngine.set_threat_proximity(0.0)
	else:
		AudioEngine.set_threat_proximity(0.0)

	# Charge & sever Dalang shadow threads with Pelita proximity!
	for c in conduits:
		if bool(c["severed"]):
			continue
		var cpos: Vector2 = c["pos"]
		if pelita.global_position.distance_to(cpos) < 78.0:
			c["charge"] = float(c["charge"]) + delta
			(c["ring"] as Polygon2D).scale = Vector2.ONE * (1.0 + float(c["charge"]) * 0.35)
			if float(c["charge"]) >= 0.85:
				c["severed"] = true
				threads_severed += 1
				(c["thread"] as Line2D).visible = false
				(c["ring"] as Polygon2D).color = Color(0.9, 0.9, 0.9, 0.95)
				AudioEngine.play_sfx("thread_sever")

	# Dalang fades gently once all 3 threads are severed!
	if threads_severed >= 3:
		dalang_root.modulate.a = move_toward(dalang_root.modulate.a, 0.18, delta * 0.6)

	player.interact_hint = hint

	# Reach Younger Sibling -> Ending_Subuh!
	if threads_severed >= 3 and player.global_position.distance_to(sibling_pos) < 58.0:
		_done = true
		AudioEngine.set_threat_proximity(0.0)
		act_completed.emit(6)

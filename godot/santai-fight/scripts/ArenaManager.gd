extends Node3D

const ROUND_TIME_SEC: float = 60.0
const WINS_NEEDED: int = 2

var bridge: WebBridge
var camera: Camera3D
var p1: Fighter
var p2: Fighter
var bot_p1: BotAI = BotAI.new()
var bot_p2: BotAI = BotAI.new()

var p1_is_bot: bool = false
var p2_is_bot: bool = true
var p1_wins: int = 0
var p2_wins: int = 0
var round_num: int = 1
var round_timer: float = ROUND_TIME_SEC

var phase: String = "intro" # intro | fighting | round_over | match_over
var phase_timer: float = 1.3
var banner_text: String = "ROUND 1 · FIGHT!"
var hitstop_timer: float = 0.0
var shake_amt: float = 0.0
var paused: bool = false
var sync_accum: float = 0.0
var spark_nodes: Array[Dictionary] = []

func _ready() -> void:
	bridge = WebBridge.new()
	add_child(bridge)
	bridge.match_init_received.connect(_on_match_init)
	bridge.player_input_received.connect(_on_player_input)
	bridge.pause_changed.connect(_on_pause_changed)

	_build_3d_stage()
	_build_camera()
	_spawn_fighters()
	_start_round(1)

func _build_3d_stage() -> void:
	# Dramatic twilight rooftop sky environment
	var env := Environment.new()
	var sky := Sky.new()
	var sky_mat := ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color("#090E24")
	sky_mat.sky_horizon_color = Color("#2D1B4E")
	sky_mat.ground_bottom_color = Color("#080B18")
	sky_mat.ground_horizon_color = Color("#1E1B4B")
	sky.sky_material = sky_mat
	env.sky = sky
	env.background_mode = Environment.BG_SKY
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#CBD5E1")
	env.ambient_light_energy = 0.72
	var world_env := WorldEnvironment.new()
	world_env.environment = env
	add_child(world_env)

	# Stadium floodlight + rim light
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48.0, 26.0, 0.0)
	sun.light_energy = 1.45
	sun.light_color = Color("#FFF7ED")
	sun.shadow_enabled = true
	add_child(sun)

	var rim := DirectionalLight3D.new()
	rim.rotation_degrees = Vector3(-25.0, -145.0, 0.0)
	rim.light_energy = 0.75
	rim.light_color = Color("#38BDF8")
	add_child(rim)

	# Solid Arena Floor StaticBody3D
	var floor_body := StaticBody3D.new()
	var floor_col := CollisionShape3D.new()
	var floor_shape := BoxShape3D.new()
	floor_shape.size = Vector3(22.0, 1.0, 10.0)
	floor_col.shape = floor_shape
	floor_col.position = Vector3(0.0, -0.5, 0.0)
	floor_body.add_child(floor_col)
	add_child(floor_body)

	# Stylized Cyber-Dojo Deck
	var deck_mat := StandardMaterial3D.new()
	deck_mat.albedo_color = Color("#16213E")
	deck_mat.roughness = 0.52
	deck_mat.metallic = 0.18
	var deck := MeshInstance3D.new()
	var deck_mesh := BoxMesh.new()
	deck_mesh.size = Vector3(16.4, 0.6, 7.6)
	deck.mesh = deck_mesh
	deck.position = Vector3(0.0, -0.3, 0.0)
	deck.material_override = deck_mat
	add_child(deck)

	# Fighting lane neon accent strips
	var cyan_mat := StandardMaterial3D.new()
	cyan_mat.albedo_color = Color("#00D4FF")
	cyan_mat.emission_enabled = true
	cyan_mat.emission = Color("#00D4FF") * 1.4

	var orange_mat := StandardMaterial3D.new()
	orange_mat.albedo_color = Color("#FF7A1A")
	orange_mat.emission_enabled = true
	orange_mat.emission = Color("#FF7A1A") * 1.4

	for side_z in [-2.6, 2.6]:
		var strip := MeshInstance3D.new()
		var sm := BoxMesh.new()
		sm.size = Vector3(15.2, 0.04, 0.14)
		strip.mesh = sm
		strip.position = Vector3(0.0, 0.02, side_z)
		strip.material_override = cyan_mat if side_z < 0.0 else orange_mat
		add_child(strip)

	# Center ring emblem on dojo floor
	var ring_mesh := TorusMesh.new()
	ring_mesh.inner_radius = 1.9
	ring_mesh.outer_radius = 2.15
	var center_ring := MeshInstance3D.new()
	center_ring.mesh = ring_mesh
	center_ring.position = Vector3(0.0, 0.02, 0.0)
	center_ring.material_override = orange_mat
	add_child(center_ring)

	# Corner glowing dojo pillars
	var pillar_mat := StandardMaterial3D.new()
	pillar_mat.albedo_color = Color("#0F172A")
	pillar_mat.roughness = 0.4
	for px in [-7.6, 7.6]:
		for pz in [-3.1, 3.1]:
			var p := MeshInstance3D.new()
			var pm := CylinderMesh.new()
			pm.top_radius = 0.28
			pm.bottom_radius = 0.34
			pm.height = 4.2
			p.mesh = pm
			p.position = Vector3(px, 2.1, pz)
			p.material_override = pillar_mat
			add_child(p)

			var cap := MeshInstance3D.new()
			var cm := SphereMesh.new()
			cm.radius = 0.34
			cm.height = 0.68
			cap.mesh = cm
			cap.position = Vector3(px, 4.3, pz)
			cap.material_override = orange_mat if px < 0.0 else cyan_mat
			add_child(cap)

	# Distant stylized skyline buildings behind the arena
	var bldg_mat := StandardMaterial3D.new()
	bldg_mat.albedo_color = Color("#0D132B")
	bldg_mat.roughness = 0.85
	var heights := [7.5, 11.2, 6.4, 14.0, 9.2, 12.6, 8.0, 10.5, 6.8]
	for i in range(heights.size()):
		var b := MeshInstance3D.new()
		var bm := BoxMesh.new()
		bm.size = Vector3(2.8, heights[i], 2.4)
		b.mesh = bm
		b.position = Vector3(-14.0 + float(i) * 3.5, heights[i] * 0.5 - 3.5, -13.0 - float(i % 2) * 3.0)
		b.material_override = bldg_mat
		add_child(b)

func _build_camera() -> void:
	camera = Camera3D.new()
	camera.fov = 42.0
	camera.position = Vector3(0.0, 3.2, 10.5)
	add_child(camera)
	camera.make_current()
	camera.look_at(Vector3(0.0, 1.35, 0.0), Vector3.UP)

func _spawn_fighters() -> void:
	p1 = Fighter.new()
	p1.configure(1, "Player 1", Color("#FF7A1A"))
	add_child(p1)

	p2 = Fighter.new()
	p2.configure(2, "RoboRico", Color("#00D4FF"))
	add_child(p2)

func _on_match_init(cfg: Dictionary) -> void:
	var n1 := str(cfg.get("p1Name", "Player 1"))
	var c1 := Color(str(cfg.get("p1Color", "#FF7A1A")))
	p1_is_bot = bool(cfg.get("p1IsBot", false))

	var n2 := str(cfg.get("p2Name", "Player 2"))
	var c2 := Color(str(cfg.get("p2Color", "#00D4FF")))
	p2_is_bot = bool(cfg.get("p2IsBot", false))

	p1.configure(1, n1, c1)
	p2.configure(2, n2, c2)
	p1.super_meter = 0.0
	p2.super_meter = 0.0
	p1.damage_dealt = 0.0
	p2.damage_dealt = 0.0
	p1_wins = 0
	p2_wins = 0
	_start_round(1)

func _on_player_input(slot: int, data: Dictionary) -> void:
	if slot == 1 and not p1_is_bot and p1 != null:
		p1.apply_input(data)
	elif slot == 2 and not p2_is_bot and p2 != null:
		p2.apply_input(data)

func _on_pause_changed(is_paused: bool) -> void:
	paused = is_paused

func _start_round(num: int) -> void:
	round_num = num
	round_timer = ROUND_TIME_SEC
	phase = "intro"
	phase_timer = 1.35
	banner_text = "ROUND " + str(round_num) + " · READY!"
	p1.reset_for_round(-3.1, 1)
	p2.reset_for_round(3.1, -1)
	_emit_state()

func _spawn_hit_sparks(pos: Vector3, is_heavy: bool, is_blocked: bool) -> void:
	var count := 12 if is_heavy else 7
	var col := Color("#00D4FF") if is_blocked else (Color("#FFC83D") if is_heavy else Color("#FF7A1A"))
	var mat := StandardMaterial3D.new()
	mat.albedo_color = col
	mat.emission_enabled = true
	mat.emission = col * 2.2

	for i in range(count):
		var m := MeshInstance3D.new()
		var sm := BoxMesh.new()
		var sz := 0.16 if is_heavy else 0.11
		sm.size = Vector3(sz, sz, sz)
		m.mesh = sm
		m.material_override = mat
		m.global_position = pos
		add_child(m)
		var vel := Vector3(randf_range(-6.5, 6.5), randf_range(1.5, 7.5), randf_range(-2.5, 2.5))
		spark_nodes.append({"node": m, "vel": vel, "life": 0.34})

func _update_sparks(dt: float) -> void:
	for i in range(spark_nodes.size() - 1, -1, -1):
		var entry: Dictionary = spark_nodes[i]
		entry["life"] = float(entry["life"]) - dt
		var n: Node3D = entry["node"]
		if float(entry["life"]) <= 0.0:
			n.queue_free()
			spark_nodes.remove_at(i)
		else:
			var v: Vector3 = entry["vel"]
			v.y -= 18.0 * dt
			entry["vel"] = v
			n.global_position += v * dt
			var sc := clampf(float(entry["life"]) / 0.34, 0.05, 1.0)
			n.scale = Vector3(sc, sc, sc)

func _physics_process(delta: float) -> void:
	var dt := clampf(delta, 0.0, 0.04)
	_update_sparks(dt)

	if paused:
		return

	# Standalone desktop keyboard testing fallback
	if not OS.has_feature("web") and not p1_is_bot:
		var kb_x := 0.0
		if Input.is_key_pressed(KEY_A): kb_x -= 1.0
		if Input.is_key_pressed(KEY_D): kb_x += 1.0
		p1.apply_input({
			"moveX": kb_x,
			"block": Input.is_key_pressed(KEY_S),
			"jump": Input.is_key_pressed(KEY_W),
			"punch": Input.is_key_pressed(KEY_F),
			"kick": Input.is_key_pressed(KEY_G),
			"special": Input.is_key_pressed(KEY_R),
		})

	if hitstop_timer > 0.0:
		hitstop_timer = maxf(0.0, hitstop_timer - dt)
		_update_camera(dt)
		return

	var can_act := (phase == "fighting")
	if can_act:
		if p1_is_bot:
			p1.apply_input(bot_p1.compute_input(dt, p1, p2))
		if p2_is_bot:
			p2.apply_input(bot_p2.compute_input(dt, p2, p1))

	var r1 := p1.step_fighter(dt, p2, can_act)
	var r2 := p2.step_fighter(dt, p1, can_act)

	# Keep fighters from overlapping horizontally
	var sep := p2.global_position.x - p1.global_position.x
	var min_sep := 0.96
	if absf(sep) < min_sep and absf(p1.global_position.y - p2.global_position.y) < 1.35:
		var push_dir := 1.0 if sep >= 0.0 else -1.0
		var push_amt := (min_sep - absf(sep)) * 0.5
		p1.global_position.x = clampf(p1.global_position.x - push_dir * push_amt, -Fighter.STAGE_HALF_X, Fighter.STAGE_HALF_X)
		p2.global_position.x = clampf(p2.global_position.x + push_dir * push_amt, -Fighter.STAGE_HALF_X, Fighter.STAGE_HALF_X)

	if bool(r1.get("hit", false)):
		_handle_hit_fx(1, 2, r1)
	if bool(r2.get("hit", false)):
		_handle_hit_fx(2, 1, r2)

	# Round state machine
	if phase == "intro":
		phase_timer -= dt
		if phase_timer <= 0.45:
			banner_text = "FIGHT!!"
		if phase_timer <= 0.0:
			phase = "fighting"
			banner_text = ""
			_emit_state()
	elif phase == "fighting":
		round_timer = maxf(0.0, round_timer - dt)
		if p1.hp <= 0.0 or p2.hp <= 0.0 or round_timer <= 0.0:
			var winner := 1
			if p2.hp > p1.hp:
				winner = 2
			elif p1.hp == p2.hp:
				winner = 1 if p1.damage_dealt >= p2.damage_dealt else 2
			if winner == 1:
				p1_wins += 1
				banner_text = "K.O.! " + p1.display_name + " takes Round " + str(round_num) + "!"
			else:
				p2_wins += 1
				banner_text = "K.O.! " + p2.display_name + " takes Round " + str(round_num) + "!"
			shake_amt = 0.42
			hitstop_timer = 0.16
			phase = "round_over"
			phase_timer = 2.1
			bridge.send_to_host({"type": "haptic", "slot": 1, "ms": 70})
			bridge.send_to_host({"type": "haptic", "slot": 2, "ms": 70})
			_emit_state()
	elif phase == "round_over":
		phase_timer -= dt
		if phase_timer <= 0.0:
			if p1_wins >= WINS_NEEDED or p2_wins >= WINS_NEEDED:
				phase = "match_over"
				var match_winner := 1 if p1_wins >= WINS_NEEDED else 2
				banner_text = (p1.display_name if match_winner == 1 else p2.display_name) + " WINS THE MATCH!"
				_emit_state()
				bridge.send_to_host({
					"type": "match_over",
					"winner": match_winner,
					"p1Wins": p1_wins,
					"p2Wins": p2_wins,
					"p1DamageDealt": roundi(p1.damage_dealt),
					"p2DamageDealt": roundi(p2.damage_dealt),
				})
			else:
				_start_round(round_num + 1)

	_update_camera(dt)

	sync_accum += dt
	if sync_accum >= 0.085:
		sync_accum = 0.0
		_emit_state()

func _handle_hit_fx(attacker_slot: int, defender_slot: int, r: Dictionary) -> void:
	var blocked := bool(r.get("blocked", false))
	var heavy := bool(r.get("heavy", false))
	var is_super := bool(r.get("super", false))
	_spawn_hit_sparks(r.get("impact_pos", Vector3.ZERO), heavy or is_super, blocked)
	hitstop_timer = 0.11 if is_super else (0.065 if heavy and not blocked else 0.03)
	shake_amt = 0.34 if is_super else (0.18 if heavy and not blocked else 0.08)
	bridge.send_to_host({"type": "haptic", "slot": defender_slot, "ms": 48 if (heavy and not blocked) else 22})
	bridge.send_to_host({"type": "haptic", "slot": attacker_slot, "ms": 20})
	_emit_state()

func _update_camera(dt: float) -> void:
	if camera == null or p1 == null or p2 == null:
		return
	var mid_x := (p1.global_position.x + p2.global_position.x) * 0.5
	var mid_y := clampf((p1.global_position.y + p2.global_position.y) * 0.5 + 1.35, 1.3, 2.8)
	var dist := absf(p1.global_position.x - p2.global_position.x)
	var target_z := clampf(7.6 + dist * 0.62, 8.2, 13.4)

	var sx := 0.0
	var sy := 0.0
	if shake_amt > 0.0:
		sx = randf_range(-shake_amt, shake_amt)
		sy = randf_range(-shake_amt, shake_amt)
		shake_amt = maxf(0.0, shake_amt - dt * 1.6)

	var target_pos := Vector3(clampf(mid_x * 0.72, -3.2, 3.2) + sx, mid_y + 1.55 + sy, target_z)
	camera.position = camera.position.lerp(target_pos, minf(1.0, dt * 8.0))
	camera.look_at(Vector3(clampf(mid_x * 0.78, -3.5, 3.5), mid_y, 0.0), Vector3.UP)

func _emit_state() -> void:
	bridge.send_to_host({
		"type": "state",
		"p1Hp": roundi(p1.hp),
		"p2Hp": roundi(p2.hp),
		"p1Super": roundi(p1.super_meter),
		"p2Super": roundi(p2.super_meter),
		"p1Wins": p1_wins,
		"p2Wins": p2_wins,
		"roundNum": round_num,
		"timer": ceili(round_timer),
		"phase": phase,
		"banner": banner_text,
		"p1State": p1.state_name_str(),
		"p2State": p2.state_name_str(),
	})

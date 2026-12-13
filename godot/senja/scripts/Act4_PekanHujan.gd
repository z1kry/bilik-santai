extends Node2D

signal act_completed(next_act: int)
signal player_died(reason: String)

const LEVEL_WIDTH := 5400.0
const STREET_Y := 530.0
const BRIDGE_Y := 340.0

var player: PlayerChild
var pelita: PelitaLantern
var cam: Camera2D
var checkpoint_pos: Vector2 = Vector2(120.0, STREET_Y - 12.0)
var respawn_timer: float = -1.0

# Monsoon Wind Gusts & Loose Zinc Sheets
var wind_t: float = 0.0
var zinc_sheets: Array[Node2D] = []

# Electrified Floodwater & Wall Breaker Puzzle
var electric_pool_rect: Rect2 = Rect2(920.0, STREET_Y - 6.0, 560.0, 180.0)
var electric_water_vis: ColorRect
var power_live: bool = true
var breaker_pos: Vector2 = Vector2(845.0, STREET_Y - 132.0)
var breaker_lamp: Polygon2D
var floating_plank: RigidBody2D

# Runaway Wooden Railcart on the KTM Steel Railway Bridge!
var railcart: Node2D
var railcart_active: bool = false
var railcart_vy: float = 0.0
var railcart_ducking: bool = false
var railcart_start_x: float = 2480.0
var low_beams: Array[Vector2] = []
var track_gaps: Array[Vector2] = [] # Vector2(x_start, x_end)
var exit_x: float = 5050.0
var _done: bool = false

func get_player() -> PlayerChild:
	return player

func _ready() -> void:
	_build_parallax_storm()
	_build_flood_and_bridge()
	_spawn_player()

func _build_parallax_storm() -> void:
	Silhouettes.add_backlit_sky(self, LEVEL_WIDTH, 0.14, 0.44, 0.18)

	# Layer 1 (0.18x): Towering KTM Steel Truss Railway Bridge silhouette
	var p1 := Silhouettes.make_parallax(self, Vector2(0.18, 0.14), -35)
	Silhouettes.add_ktm_bridge_bg(p1, -200.0, LEVEL_WIDTH, 250.0, 0.28)

	Silhouettes.add_fog_layer(self, 0.35, 190.0, LEVEL_WIDTH, 390.0, -0.045, 0.36, 0.58, -24)

	# Layer 2 (0.55x): Flooded Malaysian Colonial Shophouses (Rumah Kedai)
	var p2 := Silhouettes.make_parallax(self, Vector2(0.55, 0.42), -18)
	for sx in [220.0, 520.0, 920.0, 1380.0, 1820.0]:
		Silhouettes.add_colonial_shophouse(p2, Vector2(sx, STREET_Y + 35.0), 1.0, 0.14)

	# Heavy slanted GPUParticles2D Monsoon Rain!
	var rain := GPUParticles2D.new()
	rain.position = Vector2(2600, -80)
	rain.amount = 180
	rain.lifetime = 1.15
	rain.z_index = 22
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(2800, 20, 0)
	pm.direction = Vector3(-0.35, 1.0, 0.0)
	pm.spread = 4.0
	pm.initial_velocity_min = 680.0
	pm.initial_velocity_max = 840.0
	pm.scale_min = 1.2
	pm.scale_max = 2.4
	pm.color = Color(0.82, 0.82, 0.82, 0.48)
	rain.process_material = pm
	add_child(rain)

	# Blowing loose zinc roof sheets
	for i in range(4):
		var z := Polygon2D.new()
		z.color = Color(0.10, 0.10, 0.10, 0.9)
		z.position = Vector2(800.0 + float(i) * 900.0, 240.0 + float(i) * 45.0)
		z.polygon = PackedVector2Array([Vector2(-28, -5), Vector2(28, -5), Vector2(22, 5), Vector2(-22, 5)])
		add_child(z)
		zinc_sheets.append(z)

	# Layer 3 (1.28x, light_mask = 0): Pure black foreground power poles & flood debris
	var p3 := Silhouettes.make_parallax(self, Vector2(1.28, 1.0), 30)
	for px in range(180, int(LEVEL_WIDTH), 840):
		var pole := Polygon2D.new()
		pole.color = Color(0, 0, 0, 1)
		pole.light_mask = 0
		pole.position = Vector2(float(px), STREET_Y + 120)
		pole.polygon = PackedVector2Array([Vector2(-10, 0), Vector2(10, 0), Vector2(6, -560), Vector2(-6, -560)])
		p3.add_child(pole)

func _build_flood_and_bridge() -> void:
	# Starting flooded street boardwalk
	Silhouettes.add_solid_platform(self, Rect2(-120, STREET_Y, 1060, 220), 0.05, "wood", true)
	# Shophouse awning ledge leading to the Wall Breaker!
	Silhouettes.add_solid_platform(self, Rect2(680, STREET_Y - 102, 230, 18), 0.09, "wood", true)
	# Far flooded street & staircase climbing up to the KTM Railway Bridge
	Silhouettes.add_solid_platform(self, Rect2(1460, STREET_Y, 640, 220), 0.05, "wood", true)
	Silhouettes.add_solid_platform(self, Rect2(1960, STREET_Y - 95, 190, 20), 0.08, "iron", true)
	Silhouettes.add_solid_platform(self, Rect2(2150, BRIDGE_Y, 660, 26), 0.06, "iron", true)

	# KTM Railway Bridge Steel Track Segments (with 2 broken gaps for Runaway Railcart!)
	track_gaps = [Vector2(3350.0, 3510.0), Vector2(4260.0, 4430.0)]
	Silhouettes.add_solid_platform(self, Rect2(2810, BRIDGE_Y, 540, 24), 0.06, "iron", false)
	Silhouettes.add_solid_platform(self, Rect2(3510, BRIDGE_Y, 750, 24), 0.06, "iron", false)
	Silhouettes.add_solid_platform(self, Rect2(4430, BRIDGE_Y, 720, 24), 0.06, "iron", false)
	Silhouettes.add_ktm_bridge_bg(self, 2150.0, 5150.0, BRIDGE_Y + 20.0, 0.09)

	# Low Steel Overhead Crossbeams on KTM Bridge (Duck with CROUCH while riding Railcart!)
	low_beams = [Vector2(3040.0, BRIDGE_Y - 56.0), Vector2(3860.0, BRIDGE_Y - 56.0), Vector2(4680.0, BRIDGE_Y - 56.0)]
	for bp in low_beams:
		var beam := Polygon2D.new()
		beam.position = bp
		beam.color = Color(0.06, 0.06, 0.06, 1.0)
		beam.polygon = PackedVector2Array([Vector2(-32, -55), Vector2(32, -55), Vector2(32, 8), Vector2(-32, 8)])
		add_child(beam)

	# Electrified Floodwater Pool (water_reflection.gdshader with crackling arcs!)
	electric_water_vis = Silhouettes.add_water_surface(self, electric_pool_rect, true)

	# Wall Breaker Switch on Shophouse Awning
	var b_box := Polygon2D.new()
	b_box.position = breaker_pos
	b_box.color = Color(0.14, 0.14, 0.14, 1.0)
	b_box.polygon = PackedVector2Array([Vector2(-14, -18), Vector2(14, -18), Vector2(14, 18), Vector2(-14, 18)])
	add_child(b_box)
	breaker_lamp = Polygon2D.new()
	breaker_lamp.position = breaker_pos + Vector2(0, -6)
	breaker_lamp.color = Color(0.90, 0.90, 0.90, 1.0)
	breaker_lamp.light_mask = 0
	breaker_lamp.polygon = PackedVector2Array([Vector2(-5, -5), Vector2(5, -5), Vector2(5, 5), Vector2(-5, 5)])
	add_child(breaker_lamp)

	# Draggable Floating Wooden Plank / Tong Drum Raft (alternative insulated bridge!)
	floating_plank = RigidBody2D.new()
	floating_plank.position = Vector2(640.0, STREET_Y - 18.0)
	floating_plank.mass = 1.6
	floating_plank.lock_rotation = true
	floating_plank.collision_layer = 4
	floating_plank.collision_mask = 1 | 2
	var pcs := CollisionShape2D.new()
	var psh := RectangleShape2D.new()
	psh.size = Vector2(130, 16)
	pcs.shape = psh
	floating_plank.add_child(pcs)
	var ppoly := Polygon2D.new()
	ppoly.color = Color(0.16, 0.16, 0.16, 1.0)
	ppoly.polygon = PackedVector2Array([Vector2(-65, -8), Vector2(65, -8), Vector2(65, 8), Vector2(-65, 8)])
	floating_plank.add_child(ppoly)
	add_child(floating_plank)

	# Wooden Runaway Railcart on KTM Bridge
	railcart = Node2D.new()
	railcart.position = Vector2(railcart_start_x, BRIDGE_Y - 12.0)
	var rc_body := Polygon2D.new()
	rc_body.color = Color(0.12, 0.12, 0.12, 1.0)
	rc_body.polygon = PackedVector2Array([Vector2(-40, -14), Vector2(40, -14), Vector2(36, 4), Vector2(-36, 4)])
	railcart.add_child(rc_body)
	for wx in [-24.0, 24.0]:
		var wh := Silhouettes.add_gear_wheel(railcart, Vector2(wx, 6.0), 10.0, 6, 0.28)
		wh.z_index = 2
	railcart.set_script(null)
	add_child(railcart)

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
	cam.position_smoothing_speed = 6.5
	cam.limit_left = -80
	cam.limit_right = int(LEVEL_WIDTH)
	cam.limit_top = -120
	cam.limit_bottom = 760
	player.add_child(cam)
	cam.make_current()

func _on_player_died(reason: String) -> void:
	respawn_timer = 1.45
	railcart_active = false
	player_died.emit(reason)

func _respawn_checkpoint() -> void:
	player.reset_at(checkpoint_pos)
	railcart_active = false
	railcart.position = Vector2(railcart_start_x, BRIDGE_Y - 12.0)
	railcart_vy = 0.0

func _physics_process(delta: float) -> void:
	if _done:
		return
	if respawn_timer > 0.0:
		respawn_timer -= delta
		if respawn_timer <= 0.0:
			_respawn_checkpoint()
		return

	# Checkpoints
	if player.position.x > 1520.0 and checkpoint_pos.x < 1520.0:
		checkpoint_pos = Vector2(1560.0, STREET_Y - 14.0)
	elif player.position.x > 2240.0 and checkpoint_pos.x < 2240.0:
		checkpoint_pos = Vector2(2260.0, BRIDGE_Y - 14.0)

	# Monsoon Wind Gusts & Flying Zinc Sheets
	wind_t += delta
	var gust := -72.0 if fmod(wind_t, 6.5) > 4.2 else 0.0
	player.wind_force_x = gust if not railcart_active else 0.0
	for z in zinc_sheets:
		z.position.x -= delta * (460.0 if gust < 0.0 else 190.0)
		z.rotation += delta * 2.5
		if z.position.x < -100.0:
			z.position.x = LEVEL_WIDTH

	# Floating Plank buoyancy + Grab
	if floating_plank.position.x > 920.0:
		floating_plank.position.y = minf(floating_plank.position.y, STREET_Y - 4.0)
	var hint := ""
	if player.global_position.distance_to(floating_plank.global_position) < 68.0 and not railcart_active:
		hint = "Hold GRAB to drag wooden plank"
		if (player.phone_interact or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_SHIFT)) and player.grabbed_body == null:
			player.grabbed_body = floating_plank

	# Wall Breaker Switch (Disables Electrified Floodwater!)
	if power_live and player.global_position.distance_to(breaker_pos) < 64.0:
		hint = "Press GRAB to trip Wall Breaker (cut flood power!)"
		if player.phone_interact or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_SHIFT):
			power_live = false
			breaker_lamp.visible = false
			(electric_water_vis.material as ShaderMaterial).set_shader_parameter("electric_glow", 0.0)
			AudioEngine.play_sfx("lever")

	# Electrified Floodwater hazard (safe if power cut OR standing on floating plank!)
	var on_plank := absf(player.global_position.x - floating_plank.global_position.x) < 70.0 and player.global_position.y < floating_plank.global_position.y + 8.0
	if electric_pool_rect.has_point(player.position) and not on_plank:
		if power_live:
			AudioEngine.play_sfx("zap")
			player.kill("Electrocuted in flooded shophouse water")
			return
		else:
			player.in_water = true
	else:
		player.in_water = false

	# Runaway Wooden Railcart Escape on KTM Bridge!
	if not railcart_active and player.global_position.distance_to(railcart.global_position) < 58.0:
		hint = "Press GRAB to board Runaway Railcart!"
		if player.phone_interact or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_SHIFT):
			railcart_active = true
			AudioEngine.play_sfx("lever")

	if railcart_active:
		hint = "CROUCH under beams · JUMP across broken tracks!"
		railcart.position.x += 340.0 * delta
		var over_gap := false
		for g in track_gaps:
			if railcart.position.x > g.x and railcart.position.x < g.y:
				over_gap = true
				break

		var want_jump := player.phone_jump_pressed or Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_SPACE) or Input.is_key_pressed(KEY_UP)
		player.phone_jump_pressed = false
		var want_duck := player.phone_crouch or Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)
		player.is_crouching = want_duck

		var on_track := (not over_gap) and railcart.position.y >= BRIDGE_Y - 14.0 and railcart_vy >= 0.0
		if on_track:
			railcart.position.y = BRIDGE_Y - 12.0
			railcart_vy = 0.0
			if want_jump:
				railcart_vy = -440.0
				AudioEngine.play_sfx("step_iron")
		else:
			railcart_vy += 1080.0 * delta
			railcart.position.y += railcart_vy * delta

		player.global_position = railcart.global_position + Vector2(0, -14)
		player.velocity = Vector2(340.0, railcart_vy)

		# Low beam collision if not crouching!
		for bp in low_beams:
			if absf(railcart.position.x - bp.x) < 34.0 and railcart.position.y > BRIDGE_Y - 38.0 and not want_duck:
				player.kill("Struck a low KTM steel bridge beam")
				return

		if railcart.position.y > 760.0:
			player.kill("Plunged off the broken KTM railway bridge")
			return
	elif player.position.y > 760.0:
		player.kill("Fell into the storm floodwaters")
		return

	player.interact_hint = hint

	if player.position.x >= exit_x:
		_done = true
		act_completed.emit(5)

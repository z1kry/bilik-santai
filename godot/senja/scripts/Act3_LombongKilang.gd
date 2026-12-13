extends Node2D

signal act_completed(next_act: int)
signal player_died(reason: String)

const LEVEL_WIDTH := 4000.0
const WATER_Y := 580.0
const DECK_Y := 470.0

var player: PlayerChild
var pelita: PelitaLantern
var cam: Camera2D
var checkpoint_pos: Vector2 = Vector2(120.0, DECK_Y - 12.0)
var respawn_timer: float = -1.0

var bg_gears: Array[Node2D] = []
var chains: Array[Dictionary] = []
var saw_node: Node2D
var saw_home: Vector2 = Vector2(2620.0, DECK_Y - 10.0)
var saw_t: float = 0.0

var conveyor_rect: Rect2 = Rect2(2200.0, DECK_Y - 38.0, 680.0, 44.0)
var conveyor_dir: float = -1.0 # Initially pushes left until lever flipped!
var lever_pos: Vector2 = Vector2(2110.0, DECK_Y - 16.0)
var lever_arm: Line2D
var lever_flipped: bool = false
var lever_cd: float = 0.0

var lift_platform: StaticBody2D
var lift_progress: float = 0.0
var exit_x: float = 3740.0
var _done: bool = false

func get_player() -> PlayerChild:
	return player

func _ready() -> void:
	_build_parallax_dredge()
	_build_industrial_puzzles()
	_spawn_player()

func _build_parallax_dredge() -> void:
	Silhouettes.add_backlit_sky(self, LEVEL_WIDTH, 0.12, 0.48, 0.18)

	# Layer 1 (0.18x): Monumental Kapal Korek Tin Dredge silhouettes
	var p1 := Silhouettes.make_parallax(self, Vector2(0.18, 0.14), -35)
	Silhouettes.add_kapal_korek(p1, Vector2(620, WATER_Y + 12), 1.05, 0.28)
	Silhouettes.add_kapal_korek(p1, Vector2(1820, WATER_Y + 18), 0.92, 0.32)

	Silhouettes.add_fog_layer(self, 0.34, 210.0, LEVEL_WIDTH, 380.0, 0.015, 0.38, 0.62, -25)

	# Layer 2 (0.48x): Massive slowly turning industrial background gears
	var p2 := Silhouettes.make_parallax(self, Vector2(0.48, 0.35), -18)
	for gpos in [Vector2(420, 320), Vector2(960, 420), Vector2(1680, 290), Vector2(2420, 390)]:
		bg_gears.append(Silhouettes.add_gear_wheel(p2, gpos, randf_range(85.0, 145.0), 14, 0.14))

	# Dripping water particles
	var drips := GPUParticles2D.new()
	drips.position = Vector2(1800, 40)
	drips.amount = 36
	drips.lifetime = 2.4
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(1700, 10, 0)
	pm.gravity = Vector3(0, 460, 0)
	pm.scale_min = 1.4
	pm.scale_max = 2.6
	pm.color = Color(0.76, 0.76, 0.76, 0.55)
	drips.process_material = pm
	add_child(drips)

	# Layer 3 (1.28x, light_mask = 0): Pure black foreground industrial iron beams
	var p3 := Silhouettes.make_parallax(self, Vector2(1.28, 1.0), 30)
	for bx in range(180, int(LEVEL_WIDTH), 880):
		var col := Polygon2D.new()
		col.color = Color(0, 0, 0, 1)
		col.light_mask = 0
		col.position = Vector2(float(bx), 0)
		col.polygon = PackedVector2Array([Vector2(-24, -120), Vector2(24, -120), Vector2(28, 780), Vector2(-28, 780)])
		p3.add_child(col)

func _build_industrial_puzzles() -> void:
	# Starting iron pier
	Silhouettes.add_solid_platform(self, Rect2(-120, DECK_Y, 680, 260), 0.05, "iron", true)
	# Mid steel truss island between Swinging Chains
	Silhouettes.add_solid_platform(self, Rect2(1020, DECK_Y + 12, 340, 240), 0.05, "iron", true)
	# Conveyor & Sawblade factory deck
	Silhouettes.add_solid_platform(self, Rect2(1840, DECK_Y, 1220, 260), 0.05, "iron", true)
	# Upper exit walkway reached via Lever-activated Pulley Lift!
	Silhouettes.add_solid_platform(self, Rect2(3260, DECK_Y - 150, 740, 42), 0.05, "iron", true)

	# Dark reflective dredge water below chains
	Silhouettes.add_water_surface(self, Rect2(540, WATER_Y, 1340, 220), false)

	# 1. Swinging Iron Chains (PinJoint2D pendulum anchors over dark water!)
	for cx in [790.0, 1600.0]:
		var anchor := StaticBody2D.new()
		anchor.position = Vector2(cx, 250.0)
		var pj := PinJoint2D.new()
		pj.node_a = anchor.get_path()
		anchor.add_child(pj)

		var line := Line2D.new()
		line.width = 5.0
		line.default_color = Color(0.18, 0.18, 0.18, 1.0)
		line.points = PackedVector2Array([Vector2.ZERO, Vector2(0, 165)])
		anchor.add_child(line)

		var hook := Polygon2D.new()
		hook.color = Color(0.32, 0.32, 0.32, 1.0)
		hook.position = Vector2(0, 165)
		hook.polygon = PackedVector2Array([Vector2(-9, -6), Vector2(9, -6), Vector2(7, 12), Vector2(-7, 12)])
		anchor.add_child(hook)

		add_child(anchor)
		chains.append({"anchor": anchor, "line": line, "hook": hook, "ang": 0.25})

	# 2. Interactable Lever Switch (Reverses Conveyor Belt & raises Exit Elevator!)
	var lbase := Polygon2D.new()
	lbase.position = lever_pos
	lbase.color = Color(0.12, 0.12, 0.12, 1.0)
	lbase.polygon = PackedVector2Array([Vector2(-16, 16), Vector2(16, 16), Vector2(12, 0), Vector2(-12, 0)])
	add_child(lbase)

	lever_arm = Line2D.new()
	lever_arm.position = lever_pos
	lever_arm.width = 5.0
	lever_arm.default_color = Color(0.68, 0.68, 0.68, 1.0)
	lever_arm.points = PackedVector2Array([Vector2.ZERO, Vector2(-18, -32)])
	add_child(lever_arm)

	# Conveyor Belt visual rollers
	var conv_vis := Line2D.new()
	conv_vis.width = 6.0
	conv_vis.default_color = Color(0.35, 0.35, 0.35, 0.95)
	conv_vis.points = PackedVector2Array([Vector2(conveyor_rect.position.x, DECK_Y - 2), Vector2(conveyor_rect.end.x, DECK_Y - 2)])
	add_child(conv_vis)

	# 3. Rotating Saw / Gear Hazard sliding along factory deck
	saw_node = Silhouettes.add_gear_wheel(self, saw_home, 34.0, 12, 0.28)
	saw_node.z_index = 6

	# 4. Industrial Pulley Lift Platform
	lift_platform = Silhouettes.add_solid_platform(self, Rect2(3090, DECK_Y - 20, 130, 22), 0.14, "iron", true)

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
	cam.limit_top = -140
	cam.limit_bottom = 760
	player.add_child(cam)
	cam.make_current()

func _on_player_died(reason: String) -> void:
	respawn_timer = 1.45
	player_died.emit(reason)

func _physics_process(delta: float) -> void:
	if _done:
		return
	if respawn_timer > 0.0:
		respawn_timer -= delta
		if respawn_timer <= 0.0:
			player.reset_at(checkpoint_pos)
		return

	# Rotate monumental Kapal Korek background gears
	for i in range(bg_gears.size()):
		bg_gears[i].rotation += delta * (0.28 if i % 2 == 0 else -0.22)

	# Checkpoints
	if player.position.x > 1060.0 and checkpoint_pos.x < 1060.0:
		checkpoint_pos = Vector2(1140.0, DECK_Y - 8.0)
	elif player.position.x > 1900.0 and checkpoint_pos.x < 1900.0:
		checkpoint_pos = Vector2(1940.0, DECK_Y - 14.0)

	# Drowning / Fall into dredge water
	if player.position.y > WATER_Y + 35.0:
		AudioEngine.play_sfx("step_water")
		player.kill("Fell into the flooded tin dredge pit")
		return

	# Swinging Iron Chains grab & sway
	var hint := ""
	for ch in chains:
		var anc: Node2D = ch["anchor"]
		var line: Line2D = ch["line"]
		var hook: Polygon2D = ch["hook"]
		if player.mounted_chain_anchor == anc:
			ch["ang"] = player.chain_angle
			hint = "Swing Left/Right & press JUMP to leap!"
		else:
			ch["ang"] = sin(Time.get_ticks_msec() * 0.0018) * 0.22
			var tip := anc.global_position + Vector2(sin(float(ch["ang"])) * 165.0, cos(float(ch["ang"])) * 165.0)
			if player.mounted_chain_anchor == null and player.global_position.distance_to(tip) < 58.0:
				hint = "Press GRAB to catch swinging chain"
				if player.phone_interact or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_SHIFT):
					player.mounted_chain_anchor = anc
					player.chain_angle = float(ch["ang"])
					player.chain_ang_vel = clampf(player.velocity.x * 0.008, -2.0, 2.0)
					AudioEngine.play_sfx("step_iron")
		var end_local := Vector2(sin(float(ch["ang"])) * 165.0, cos(float(ch["ang"])) * 165.0)
		line.points = PackedVector2Array([Vector2.ZERO, end_local])
		hook.position = end_local

	# Lever Switch (Reverses Conveyor Belt + Activates Exit Pulley Lift!)
	lever_cd = maxf(0.0, lever_cd - delta)
	if player.global_position.distance_to(lever_pos) < 62.0:
		hint = "Press GRAB to flip Conveyor & Lift Lever"
		if lever_cd <= 0.0 and (player.phone_interact or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_SHIFT)):
			lever_cd = 0.6
			lever_flipped = not lever_flipped
			conveyor_dir = 1.0 if lever_flipped else -1.0
			lever_arm.points = PackedVector2Array([Vector2.ZERO, Vector2(18.0 if lever_flipped else -18.0, -32.0)])
			AudioEngine.play_sfx("lever")

	player.interact_hint = hint
	player.conveyor_vel_x = (conveyor_dir * 135.0) if conveyor_rect.has_point(player.position) else 0.0

	# Rotating Saw / Gear Hazard
	saw_t += delta
	saw_node.rotation += delta * 6.5 * conveyor_dir
	saw_node.position.x = saw_home.x + sin(saw_t * 1.45) * 145.0
	if player.global_position.distance_to(saw_node.global_position) < 36.0:
		player.kill("Caught in the Kapal Korek dredge saw")
		return

	# Pulley Lift rises smoothly when Lever is flipped
	lift_progress = move_toward(lift_progress, 1.0 if lever_flipped else 0.0, delta * 0.55)
	lift_platform.position.y = lerpf(DECK_Y - 10.0, DECK_Y - 144.0, lift_progress)

	if player.position.x >= exit_x:
		_done = true
		act_completed.emit(4)

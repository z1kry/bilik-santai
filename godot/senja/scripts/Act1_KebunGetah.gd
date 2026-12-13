extends Node2D

signal act_completed(next_act: int)
signal player_died(reason: String)

const LEVEL_WIDTH := 4200.0
const GROUND_Y := 560.0

var player: PlayerChild
var pelita: PelitaLantern
var cam: Camera2D
var checkpoint_pos: Vector2 = Vector2(150.0, GROUND_Y - 12.0)
var respawn_timer: float = -1.0

# Interactive Puzzle References
var crate: RigidBody2D
var jerat_armed: bool = true
var jerat_pos: Vector2 = Vector2(920.0, GROUND_Y - 6.0)
var jerat_jaws: Polygon2D

var pulley_pan_pos: Vector2 = Vector2(1520.0, GROUND_Y - 16.0)
var pulley_platform: StaticBody2D
var pulley_rope: Line2D
var pulley_weight: float = 0.0

var bamboo_planks: Array[Dictionary] = []

# Hantu Galah Stealth Encounter
var hantu_node: Node2D
var hantu_gaze_poly: Polygon2D
var hantu_pos: Vector2 = Vector2(3150.0, GROUND_Y)
var hantu_sweep_t: float = 0.0
var hantu_sweeping: bool = false
var hide_zones: Array[Rect2] = []
var mud_rect: Rect2 = Rect2(1240.0, GROUND_Y - 22.0, 350.0, 44.0)
var gate_x: float = 3920.0
var _done: bool = false

func get_player() -> PlayerChild:
	return player

func _ready() -> void:
	_build_parallax_estate()
	_build_terrain_and_puzzles()
	_build_hantu_galah()
	_spawn_player()

func _build_parallax_estate() -> void:
	# Layer 0: Backlit misty dusk sky
	Silhouettes.add_backlit_sky(self, LEVEL_WIDTH, 0.14, 0.56, 0.24)

	# Layer 1 (0.20x): Distant rubber tree silhouettes
	var p1 := Silhouettes.make_parallax(self, Vector2(0.20, 0.15), -35)
	for x in range(-100, int(LEVEL_WIDTH), 175):
		Silhouettes.add_rubber_tree(p1, Vector2(float(x), GROUND_Y + 30.0), randf_range(0.6, 0.85), randf_range(0.85, 1.1), 0.34, false, false, false)

	# Mid-depth scrolling mist shader
	Silhouettes.add_fog_layer(self, 0.36, 220.0, LEVEL_WIDTH, 420.0, 0.018, 0.42, 0.68, -25)

	# Layer 2 (0.55x): Midground rubber estate with latex tapping cups
	var p2 := Silhouettes.make_parallax(self, Vector2(0.55, 0.40), -18)
	for x in range(40, int(LEVEL_WIDTH), 280):
		Silhouettes.add_rubber_tree(p2, Vector2(float(x), GROUND_Y + 18.0), randf_range(0.85, 1.15), randf_range(0.95, 1.2), 0.16, true, false, false)

	# Gameplay plane ambient rubber trunks with LightOccluder2D shadows
	for tx in [460.0, 1140.0, 2660.0, 3440.0, 3810.0]:
		Silhouettes.add_rubber_tree(self, Vector2(tx, GROUND_Y + 8.0), 1.0, 1.05, 0.07, true, true, false)

	# Low creeping mist
	Silhouettes.add_fog_layer(self, 0.85, 420.0, LEVEL_WIDTH, 220.0, -0.025, 0.34, 0.58, 15)

	# Layer 3 (1.28x, light_mask = 0): Pitch-black #000000 Wayang Kulit foreground silhouettes!
	var p3 := Silhouettes.make_parallax(self, Vector2(1.28, 1.0), 30)
	for x in range(80, int(LEVEL_WIDTH) + 400, 620):
		Silhouettes.add_rubber_tree(p3, Vector2(float(x), GROUND_Y + 95.0), 1.45, 1.35, 0.0, true, false, true)

func _build_terrain_and_puzzles() -> void:
	# Opening stretch + muddy embankment
	Silhouettes.add_solid_platform(self, Rect2(-200, GROUND_Y, 1950, 260), 0.03, "mud", true)
	# Upper ridge reached via Counterweight Pulley Platform
	Silhouettes.add_solid_platform(self, Rect2(1840, GROUND_Y - 120, 340, 380), 0.03, "mud", true)
	# Far ledge after Collapsing Bamboo Bridge + Hantu Galah stretch + Kampung Gate
	Silhouettes.add_solid_platform(self, Rect2(2620, GROUND_Y, 1650, 260), 0.03, "mud", true)

	# Muddy Embankment visual patch
	var mud := Polygon2D.new()
	mud.color = Color(0.08, 0.08, 0.08, 0.92)
	mud.polygon = PackedVector2Array([
		Vector2(mud_rect.position.x, GROUND_Y + 2),
		Vector2(mud_rect.end.x, GROUND_Y + 2),
		Vector2(mud_rect.end.x - 16, GROUND_Y - 7),
		Vector2(mud_rect.position.x + 18, GROUND_Y - 6),
	])
	add_child(mud)

	# 1. Jerat (Hidden Metallic Boar Trap)
	var jerat_base := Node2D.new()
	jerat_base.position = jerat_pos
	jerat_jaws = Polygon2D.new()
	jerat_jaws.color = Color(0.32, 0.32, 0.32, 1.0)
	jerat_jaws.polygon = PackedVector2Array([
		Vector2(-24, 4), Vector2(-18, -8), Vector2(-10, 0), Vector2(0, -10),
		Vector2(10, 0), Vector2(18, -8), Vector2(24, 4)
	])
	jerat_base.add_child(jerat_jaws)
	add_child(jerat_base)

	# 2. Draggable Wooden Crate (for triggering Jerat OR weighing down the Pulley Counterweight!)
	crate = RigidBody2D.new()
	crate.position = Vector2(690.0, GROUND_Y - 26.0)
	crate.mass = 2.8
	crate.lock_rotation = true
	crate.collision_layer = 4
	crate.collision_mask = 1 | 2 | 4
	var ccs := CollisionShape2D.new()
	var csh := RectangleShape2D.new()
	csh.size = Vector2(46, 46)
	ccs.shape = csh
	crate.add_child(ccs)
	var cpoly := Polygon2D.new()
	cpoly.color = Color(0.11, 0.11, 0.11, 1.0)
	cpoly.polygon = PackedVector2Array([Vector2(-23, -23), Vector2(23, -23), Vector2(23, 23), Vector2(-23, 23)])
	crate.add_child(cpoly)
	var cross := Line2D.new()
	cross.width = 2.5
	cross.default_color = Color(0.28, 0.28, 0.28, 0.9)
	cross.points = PackedVector2Array([Vector2(-20, -20), Vector2(20, 20), Vector2(20, -20), Vector2(-20, 20)])
	crate.add_child(cross)
	Silhouettes.add_occluder_rect(crate, Rect2(-23, -23, 46, 46))
	add_child(crate)

	# 3. Rope / Pulley Counterweight Platform (PinJoint2D pulley wheel + rising lift)
	var wheel_anchor := StaticBody2D.new()
	wheel_anchor.position = Vector2(1635.0, GROUND_Y - 260.0)
	var wheel_vis := Silhouettes.add_gear_wheel(wheel_anchor, Vector2.ZERO, 22.0, 10, 0.18)
	wheel_vis.z_index = 2
	var pin := PinJoint2D.new()
	pin.node_a = wheel_anchor.get_path()
	wheel_anchor.add_child(pin)
	add_child(wheel_anchor)

	# Counterweight pan marker
	var pan := Polygon2D.new()
	pan.color = Color(0.22, 0.22, 0.22, 1.0)
	pan.position = pulley_pan_pos
	pan.polygon = PackedVector2Array([Vector2(-38, 0), Vector2(38, 0), Vector2(32, 10), Vector2(-32, 10)])
	add_child(pan)

	pulley_platform = Silhouettes.add_solid_platform(self, Rect2(1690, GROUND_Y - 24, 130, 20), 0.12, "wood", true)

	pulley_rope = Line2D.new()
	pulley_rope.width = 3.0
	pulley_rope.default_color = Color(0.45, 0.45, 0.45, 0.9)
	pulley_rope.points = PackedVector2Array([
		pulley_pan_pos, Vector2(1520, GROUND_Y - 260), Vector2(1755, GROUND_Y - 260), pulley_platform.position
	])
	add_child(pulley_rope)

	# 4. Collapsing Bamboo Bridge (planks drop 0.4s after contact!)
	for i in range(5):
		var px := 2205.0 + float(i) * 84.0
		var py := GROUND_Y - 110.0 + float(i) * 20.0
		var plank := Silhouettes.add_solid_platform(self, Rect2(px, py, 74, 14), 0.14, "wood", false)
		bamboo_planks.append({
			"body": plank, "home": plank.position, "triggered": false,
			"timer": 0.4, "falling": false, "vy": 0.0
		})

	# 5. Fallen Trunk & Boulders (Hide Cover against Hantu Galah!)
	var covers := [Vector2(2840, GROUND_Y), Vector2(3190, GROUND_Y), Vector2(3540, GROUND_Y)]
	for cp in covers:
		var rock := Polygon2D.new()
		rock.position = cp
		rock.color = Color(0.05, 0.05, 0.05, 1.0)
		rock.polygon = PackedVector2Array([
			Vector2(-48, 0), Vector2(-38, -42), Vector2(-8, -54), Vector2(32, -46), Vector2(52, 0)
		])
		Silhouettes.add_occluder_rect(rock, Rect2(-44, -48, 88, 48))
		add_child(rock)
		hide_zones.append(Rect2(cp.x - 52.0, cp.y - 75.0, 104.0, 80.0))

	# 6. Kampung Timber Gate (Exit to Act 2)
	var gate := Node2D.new()
	gate.position = Vector2(gate_x, GROUND_Y)
	var gp := Polygon2D.new()
	gp.color = Color(0.06, 0.06, 0.06, 1.0)
	gp.polygon = PackedVector2Array([
		Vector2(-24, 0), Vector2(-24, -180), Vector2(-46, -188), Vector2(0, -225),
		Vector2(46, -188), Vector2(24, -180), Vector2(24, 0), Vector2(10, 0),
		Vector2(10, -155), Vector2(-10, -155), Vector2(-10, 0)
	])
	gate.add_child(gp)
	add_child(gate)

func _build_hantu_galah() -> void:
	hantu_node = Node2D.new()
	hantu_node.position = hantu_pos
	hantu_node.z_index = -4

	# Towering gaunt branching silhouette (matches Act 1 concept!)
	var body := Polygon2D.new()
	body.color = Color(0.11, 0.11, 0.11, 0.92)
	body.polygon = PackedVector2Array([
		Vector2(-26, 0), Vector2(-18, -145), Vector2(-32, -260), Vector2(-22, -355),
		Vector2(-38, -415), Vector2(-12, -430), Vector2(0, -475), Vector2(16, -430),
		Vector2(42, -410), Vector2(24, -350), Vector2(36, -255), Vector2(22, -145),
		Vector2(28, 0), Vector2(10, 0), Vector2(6, -155), Vector2(-6, -155), Vector2(-12, 0)
	])
	hantu_node.add_child(body)

	# Long clawed arms
	for sx in [-1.0, 1.0]:
		var arm := Line2D.new()
		arm.width = 12.0
		arm.default_color = Color(0.11, 0.11, 0.11, 0.92)
		arm.points = PackedVector2Array([Vector2(sx * 24, -340), Vector2(sx * 68, -245), Vector2(sx * 82, -145)])
		hantu_node.add_child(arm)

	# Glowing white Hantu Galah eyes
	for ex in [-9.0, 9.0]:
		var eye := Polygon2D.new()
		eye.color = Color(0.90, 0.90, 0.90, 1.0)
		eye.light_mask = 0
		eye.position = Vector2(ex, -396)
		eye.polygon = PackedVector2Array([Vector2(-4, -3), Vector2(4, -3), Vector2(3, 3), Vector2(-3, 3)])
		hantu_node.add_child(eye)

	# Sweeping pale gaze cone (danger when sweeping & player not hiding!)
	hantu_gaze_poly = Polygon2D.new()
	hantu_gaze_poly.color = Color(0.84, 0.84, 0.84, 0.16)
	hantu_gaze_poly.position = Vector2(0, -396)
	hantu_gaze_poly.polygon = PackedVector2Array([
		Vector2.ZERO, Vector2(-260, 420), Vector2(260, 420)
	])
	hantu_gaze_poly.visible = false
	hantu_node.add_child(hantu_gaze_poly)
	add_child(hantu_node)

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

func _respawn_checkpoint() -> void:
	player.reset_at(checkpoint_pos)
	for bp in bamboo_planks:
		bp["triggered"] = false
		bp["falling"] = false
		bp["timer"] = 0.4
		bp["vy"] = 0.0
		(bp["body"] as StaticBody2D).position = bp["home"]

func _physics_process(delta: float) -> void:
	if _done:
		return
	if respawn_timer > 0.0:
		respawn_timer -= delta
		if respawn_timer <= 0.0:
			_respawn_checkpoint()
		return

	# Checkpoints along Act 1
	if player.position.x > 1880.0 and checkpoint_pos.x < 1880.0:
		checkpoint_pos = Vector2(1910.0, GROUND_Y - 135.0)
	elif player.position.x > 2680.0 and checkpoint_pos.x < 2680.0:
		checkpoint_pos = Vector2(2710.0, GROUND_Y - 14.0)

	# Fall into ravine death
	if player.position.y > 760.0:
		player.kill("Fell into the dark ravine")
		return

	# Mud slowdown & Crate grab detection
	player.in_mud = mud_rect.has_point(player.position)
	var near_crate := player.global_position.distance_to(crate.global_position) < 62.0
	if near_crate:
		player.interact_hint = "Hold GRAB to drag crate"
		if (player.phone_interact or Input.is_key_pressed(KEY_E) or Input.is_key_pressed(KEY_SHIFT)) and player.grabbed_body == null:
			player.grabbed_body = crate
	else:
		player.interact_hint = ""

	# 1. Jerat Boar Trap check (crate disables it; player dies if armed!)
	if jerat_armed:
		if crate.global_position.distance_to(jerat_pos) < 38.0:
			jerat_armed = false
			jerat_jaws.scale = Vector2(0.55, 1.3)
			AudioEngine.play_sfx("trap_snap")
		elif player.global_position.distance_to(jerat_pos) < 26.0 and not player.is_dead:
			jerat_armed = false
			jerat_jaws.scale = Vector2(0.55, 1.3)
			AudioEngine.play_sfx("trap_snap")
			player.kill("Caught in a hidden Jerat boar trap")
			return

	# 2. Counterweight Pulley Platform (crate on pan lifts platform to upper ridge!)
	var weighted := crate.global_position.distance_to(pulley_pan_pos) < 58.0
	pulley_weight = move_toward(pulley_weight, 1.0 if weighted else 0.0, delta * 1.1)
	pulley_platform.position.y = lerpf(GROUND_Y - 14.0, GROUND_Y - 122.0, pulley_weight)
	pulley_rope.points = PackedVector2Array([
		pulley_pan_pos + Vector2(0, pulley_weight * 14.0),
		Vector2(1520, GROUND_Y - 260),
		Vector2(1755, GROUND_Y - 260),
		pulley_platform.position
	])

	# 3. Collapsing Bamboo Bridge (0.4s drop after footstep contact)
	for bp in bamboo_planks:
		var body: StaticBody2D = bp["body"]
		if not bool(bp["triggered"]) and not bool(bp["falling"]):
			if absf(player.global_position.x - body.global_position.x) < 38.0 and absf(player.global_position.y - (body.global_position.y - 7.0)) < 20.0:
				bp["triggered"] = true
				AudioEngine.play_sfx("bamboo_crack")
		elif bool(bp["triggered"]) and not bool(bp["falling"]):
			bp["timer"] = float(bp["timer"]) - delta
			body.position.x = (bp["home"] as Vector2).x + sin(float(bp["timer"]) * 65.0) * 3.0
			if float(bp["timer"]) <= 0.0:
				bp["falling"] = true
		elif bool(bp["falling"]):
			bp["vy"] = float(bp["vy"]) + 920.0 * delta
			body.position.y += float(bp["vy"]) * delta

	# 4. Hide Zones & Hantu Galah Stealth Encounter (Dynamic Silence-Drop!)
	var in_cover := false
	for hz in hide_zones:
		if hz.has_point(player.position):
			in_cover = true
			break
	player.in_hide_zone = in_cover
	if in_cover and player.position.x > 2720.0:
		player.interact_hint = "Hold CROUCH to hide Pelita"

	var dist_hantu := absf(player.position.x - hantu_pos.x)
	if player.position.x > 2650.0 and player.position.x < 3750.0:
		var threat := clampf(1.0 - (dist_hantu / 780.0), 0.25, 1.0)
		AudioEngine.set_threat_proximity(threat)
		hantu_sweep_t += delta
		# Cycle: 2.8s calm -> 2.4s sweeping glowing gaze!
		var cyc := fmod(hantu_sweep_t, 5.2)
		hantu_sweeping = cyc > 2.8
		hantu_gaze_poly.visible = hantu_sweeping
		hantu_gaze_poly.rotation = sin((cyc - 2.8) * 1.4) * 0.55 if hantu_sweeping else 0.0
		hantu_node.position.x = lerpf(hantu_node.position.x, clampf(player.position.x + 110.0, 2900.0, 3600.0), delta * 0.45)

		if hantu_sweeping and not player.is_hiding and absf(player.position.x - hantu_node.position.x) < 280.0:
			player.kill("Spotted by Hantu Galah in the mist")
			return
	else:
		AudioEngine.set_threat_proximity(0.0)
		hantu_gaze_poly.visible = false

	# 5. Reach Kampung Gate -> Act 2!
	if player.position.x >= gate_x:
		_done = true
		AudioEngine.set_threat_proximity(0.0)
		act_completed.emit(2)

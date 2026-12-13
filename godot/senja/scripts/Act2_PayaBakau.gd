extends Node2D

signal act_completed(next_act: int)
signal player_died(reason: String)

const LEVEL_WIDTH := 4300.0
const WATER_Y := 510.0
const DOCK_Y := 478.0

var player: PlayerChild
var pelita: PelitaLantern
var cam: Camera2D
var checkpoint_pos: Vector2 = Vector2(140.0, DOCK_Y - 12.0)
var respawn_timer: float = -1.0

var sampan: RigidBody2D
var water_rect: Rect2 = Rect2(460.0, WATER_Y, 2650.0, 260.0)
var floaters: Array[Dictionary] = []
var exit_x: float = 4040.0
var _done: bool = false

func get_player() -> PlayerChild:
	return player

func _ready() -> void:
	_build_parallax_mangrove()
	_build_swamp_puzzles()
	_build_floaters()
	_spawn_player()

func _build_parallax_mangrove() -> void:
	Silhouettes.add_backlit_sky(self, LEVEL_WIDTH, 0.14, 0.54, 0.22)

	# Layer 1 (0.20x): Distant mangrove treeline
	var p1 := Silhouettes.make_parallax(self, Vector2(0.20, 0.15), -35)
	for x in range(-100, int(LEVEL_WIDTH), 220):
		Silhouettes.add_rubber_tree(p1, Vector2(float(x), WATER_Y + 25.0), 0.75, 0.9, 0.34, false, false, false)

	Silhouettes.add_fog_layer(self, 0.38, 190.0, LEVEL_WIDTH, 390.0, 0.016, 0.44, 0.66, -24)

	# Layer 2 (0.55x): Weathered Malay Stilt Houses along the swamp!
	var p2 := Silhouettes.make_parallax(self, Vector2(0.55, 0.40), -18)
	for hx in [260.0, 720.0, 1540.0, 2680.0, 3480.0]:
		Silhouettes.add_stilt_house(p2, Vector2(hx, WATER_Y + 42.0), 1.05, 0.14)

	# Layer 3 (1.28x, light_mask = 0): Pure black foreground mangrove roots
	var p3 := Silhouettes.make_parallax(self, Vector2(1.28, 1.0), 30)
	for rx in range(60, int(LEVEL_WIDTH), 760):
		Silhouettes.add_rubber_tree(p3, Vector2(float(rx), WATER_Y + 135.0), 1.4, 1.25, 0.0, false, false, true)

func _build_swamp_puzzles() -> void:
	# Starting wooden stilt jetty
	Silhouettes.add_solid_platform(self, Rect2(-120, DOCK_Y, 620, 42), 0.06, "wood", true)
	# Mid-swamp jetty (end of Sampan channel, start of Underwater Mangrove Root Dive)
	Silhouettes.add_solid_platform(self, Rect2(1460, DOCK_Y, 310, 42), 0.06, "wood", true)
	# Submerged Mangrove Root Arch Barrier (must dive UNDER with 6s breath limit!)
	Silhouettes.add_solid_platform(self, Rect2(1890, 240, 460, 345), 0.04, "wood", true)
	# Underwater riverbed floor
	Silhouettes.add_solid_platform(self, Rect2(440, 680, 2720, 120), 0.03, "mud", false)
	# Far mangrove dock & Floater stealth boardwalk leading to Tin Mine
	Silhouettes.add_solid_platform(self, Rect2(2520, DOCK_Y, 1750, 46), 0.06, "wood", true)

	# Real-time reflective swamp water shader (water_reflection.gdshader)
	Silhouettes.add_water_surface(self, water_rect, false)

	# 1. Buoyant RigidBody2D Wooden Sampan Boat
	sampan = RigidBody2D.new()
	sampan.position = Vector2(610.0, WATER_Y - 6.0)
	sampan.mass = 2.0
	sampan.gravity_scale = 0.0
	sampan.linear_damp = 2.6
	sampan.lock_rotation = true
	sampan.collision_layer = 4
	sampan.collision_mask = 1 | 2
	var scs := CollisionShape2D.new()
	var ssh := RectangleShape2D.new()
	ssh.size = Vector2(118, 18)
	scs.shape = ssh
	sampan.add_child(scs)

	var hull := Polygon2D.new()
	hull.color = Color(0.05, 0.05, 0.05, 1.0)
	hull.polygon = PackedVector2Array([
		Vector2(-68, -14), Vector2(68, -14), Vector2(54, 10), Vector2(-54, 10)
	])
	sampan.add_child(hull)
	var rim := Line2D.new()
	rim.width = 2.2
	rim.default_color = Color(0.32, 0.32, 0.32, 0.85)
	rim.points = PackedVector2Array([Vector2(-68, -14), Vector2(68, -14)])
	sampan.add_child(rim)
	add_child(sampan)

	# Tin mine rusted entrance archway at right edge
	var arch := Polygon2D.new()
	arch.position = Vector2(exit_x, DOCK_Y)
	arch.color = Color(0.05, 0.05, 0.05, 1.0)
	arch.polygon = PackedVector2Array([
		Vector2(-40, 0), Vector2(-40, -170), Vector2(40, -170), Vector2(40, 0),
		Vector2(20, 0), Vector2(20, -140), Vector2(-20, -140), Vector2(-20, 0)
	])
	add_child(arch)

func _build_floaters() -> void:
	# 3 Penanggal-inspired glowing floating orbs patrolling the far boardwalk!
	for i in range(3):
		var fn := Node2D.new()
		var home := Vector2(3020.0 + float(i) * 260.0, DOCK_Y - 128.0)
		fn.position = home
		fn.z_index = 16

		# Eerie glowing head orb
		var orb := Polygon2D.new()
		orb.color = Color(0.86, 0.86, 0.86, 0.92)
		orb.light_mask = 0
		var pts := PackedVector2Array()
		for k in range(12):
			var a := float(k) / 12.0 * TAU
			pts.append(Vector2(cos(a) * 15.0, sin(a) * 17.0))
		orb.polygon = pts
		fn.add_child(orb)

		# Dark hollow eyes
		for ex in [-5.0, 5.0]:
			var ey := Polygon2D.new()
			ey.color = Color(0.03, 0.03, 0.03, 1.0)
			ey.position = Vector2(ex, -2)
			ey.polygon = PackedVector2Array([Vector2(-2.5, -2.5), Vector2(2.5, -2.5), Vector2(2, 2.5), Vector2(-2, 2.5)])
			fn.add_child(ey)

		# Trailing shadow tendrils below the orb
		for tx in [-7.0, 0.0, 7.0]:
			var tendril := Line2D.new()
			tendril.width = 2.6
			tendril.default_color = Color(0.28, 0.28, 0.28, 0.85)
			tendril.points = PackedVector2Array([Vector2(tx, 14), Vector2(tx * 1.4, 34), Vector2(tx * 0.6, 54)])
			fn.add_child(tendril)

		# Spatial AudioStreamPlayer2D spirit hum!
		var hum := AudioEngine.create_spatial_spirit_hum()
		fn.add_child(hum)
		hum.play()

		add_child(fn)
		floaters.append({"node": fn, "home": home, "phase": float(i) * 2.1})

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

func _respawn_checkpoint() -> void:
	player.reset_at(checkpoint_pos)
	if checkpoint_pos.x < 1400.0:
		sampan.global_position = Vector2(610.0, WATER_Y - 6.0)
		sampan.linear_velocity = Vector2.ZERO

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
		checkpoint_pos = Vector2(1560.0, DOCK_Y - 14.0)
	elif player.position.x > 2600.0 and checkpoint_pos.x < 2600.0:
		checkpoint_pos = Vector2(2640.0, DOCK_Y - 14.0)

	# Keep Sampan buoyant on surface inside channel
	sampan.position.y = WATER_Y - 6.0 + sin(Time.get_ticks_msec() * 0.003) * 3.0
	sampan.position.x = clampf(sampan.position.x, 540.0, 1410.0)

	# Detect standing on Sampan
	var on_boat := absf(player.global_position.x - sampan.global_position.x) < 64.0 and absf(player.global_position.y - (sampan.global_position.y - 12.0)) < 28.0
	player.mounted_sampan = sampan if on_boat else null

	# Buoyant Water & Submerged Mangrove Root Dive (6s Breath!)
	var in_w := water_rect.has_point(player.position) and not on_boat
	player.in_water = in_w
	player.submerged = in_w and player.position.y > WATER_Y + 34.0

	if on_boat:
		player.interact_hint = "Hold GRAB + Right to pole Sampan"
	elif in_w:
		player.interact_hint = "Hold CROUCH to dive under roots (6s air)"
	elif player.position.x > 2650.0 and player.pelita_carried:
		player.interact_hint = "Press PELITA (F) to drop lantern & lure Floaters!"
	elif not player.pelita_carried:
		player.interact_hint = "Slip past Floaters in the dark!"
	else:
		player.interact_hint = ""

	# The Floaters AI: Drawn to the bright Pelita lantern! Drop Pelita to lure them away!
	var max_threat := 0.0
	var lure_target := pelita.global_position if not player.pelita_carried else player.global_position
	var lure_active := (not player.pelita_carried) or (not player.is_hiding)
	for fl in floaters:
		var fn: Node2D = fl["node"]
		fl["phase"] = float(fl["phase"]) + delta * 2.4
		var home: Vector2 = fl["home"]
		var goal := home + Vector2(sin(float(fl["phase"]) * 0.7) * 85.0, cos(float(fl["phase"])) * 22.0)

		if lure_active and fn.global_position.distance_to(lure_target) < 420.0:
			goal = lure_target + Vector2(0, -32.0)

		fn.global_position = fn.global_position.lerp(goal, clampf(delta * 1.45, 0.0, 1.0))

		var d_pl := fn.global_position.distance_to(player.global_position + Vector2(0, -28))
		if d_pl < 440.0:
			max_threat = maxf(max_threat, clampf(1.0 - d_pl / 440.0, 0.2, 1.0))
		if d_pl < 34.0 and not player.is_dead:
			player.kill("Consumed by a Penanggal Floater")
			return

	AudioEngine.set_threat_proximity(max_threat)

	if player.position.x >= exit_x:
		_done = true
		AudioEngine.set_threat_proximity(0.0)
		act_completed.emit(3)

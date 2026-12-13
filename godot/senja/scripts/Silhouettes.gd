class_name Silhouettes
extends RefCounted

static var _shared_fog_noise: NoiseTexture2D = null

static func get_fog_noise() -> NoiseTexture2D:
	if _shared_fog_noise == null:
		var fn := FastNoiseLite.new()
		fn.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
		fn.frequency = 0.012
		fn.fractal_octaves = 3
		_shared_fog_noise = NoiseTexture2D.new()
		_shared_fog_noise.width = 256
		_shared_fog_noise.height = 128
		_shared_fog_noise.seamless = true
		_shared_fog_noise.noise = fn
	return _shared_fog_noise

static func make_parallax(parent: Node, scroll_scale: Vector2, z_idx: int = 0) -> Parallax2D:
	var p := Parallax2D.new()
	p.scroll_scale = scroll_scale
	p.z_index = z_idx
	parent.add_child(p)
	return p

static func add_occluder_rect(parent: Node2D, rect: Rect2) -> void:
	var occ := LightOccluder2D.new()
	var poly := OccluderPolygon2D.new()
	poly.polygon = PackedVector2Array([
		rect.position,
		Vector2(rect.end.x, rect.position.y),
		rect.end,
		Vector2(rect.position.x, rect.end.y)
	])
	occ.occluder = poly
	parent.add_child(occ)

static func add_backlit_sky(parent: Node, width: float, top_lum: float = 0.16, mid_lum: float = 0.52, bot_lum: float = 0.24) -> Parallax2D:
	var p := make_parallax(parent, Vector2(0.06, 0.04), -50)
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.56, 1.0])
	grad.colors = PackedColorArray([
		Color(top_lum, top_lum, top_lum, 1.0),
		Color(mid_lum, mid_lum, mid_lum, 1.0),
		Color(bot_lum, bot_lum, bot_lum, 1.0),
	])
	var tex := GradientTexture2D.new()
	tex.gradient = grad
	tex.fill = GradientTexture2D.FILL_LINEAR
	tex.fill_from = Vector2(0.5, 0.0)
	tex.fill_to = Vector2(0.5, 1.0)
	tex.width = 64
	tex.height = 256

	var sp := Sprite2D.new()
	sp.texture = tex
	sp.centered = false
	sp.position = Vector2(-400, -320)
	sp.scale = Vector2((width + 1800.0) / 64.0, 1300.0 / 256.0)
	p.add_child(sp)

	# Soft backlit dusk halo (Limbo mist glow)
	var halo_g := Gradient.new()
	halo_g.offsets = PackedFloat32Array([0.0, 0.45, 1.0])
	halo_g.colors = PackedColorArray([
		Color(0.84, 0.84, 0.84, 0.55),
		Color(0.52, 0.52, 0.52, 0.22),
		Color(0.0, 0.0, 0.0, 0.0),
	])
	var htex := GradientTexture2D.new()
	htex.gradient = halo_g
	htex.fill = GradientTexture2D.FILL_RADIAL
	htex.fill_from = Vector2(0.5, 0.5)
	htex.fill_to = Vector2(0.5, 0.0)
	htex.width = 256
	htex.height = 256

	var moon := Sprite2D.new()
	moon.texture = htex
	moon.position = Vector2(680, 260)
	moon.scale = Vector2(3.6, 2.5)
	p.add_child(moon)
	return p

static func add_fog_layer(parent: Node, scroll_x: float, y_pos: float, width: float, height: float, speed_x: float, density: float, brightness: float, z_idx: int) -> Parallax2D:
	var p := make_parallax(parent, Vector2(scroll_x, 0.25), z_idx)
	var r := ColorRect.new()
	r.position = Vector2(-400, y_pos)
	r.size = Vector2(width + 1200.0, height)
	r.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/fog_layer.gdshader")
	mat.set_shader_parameter("noise_tex", get_fog_noise())
	mat.set_shader_parameter("scroll_speed", Vector2(speed_x, 0.003))
	mat.set_shader_parameter("density", density)
	mat.set_shader_parameter("brightness", brightness)
	r.material = mat
	p.add_child(r)
	return p

static func add_solid_platform(parent: Node, rect: Rect2, shade: float = 0.04, surface: String = "mud", with_occluder: bool = true) -> StaticBody2D:
	var sb := StaticBody2D.new()
	sb.position = rect.position + rect.size * 0.5
	sb.set_meta("surface", surface)
	var cs := CollisionShape2D.new()
	var sh := RectangleShape2D.new()
	sh.size = rect.size
	cs.shape = sh
	sb.add_child(cs)

	var poly := Polygon2D.new()
	poly.color = Color(shade, shade, shade, 1.0)
	var hw := rect.size.x * 0.5
	var hh := rect.size.y * 0.5
	var pts := PackedVector2Array()
	var segs := clampi(int(rect.size.x / 42.0), 4, 40)
	for i in range(segs + 1):
		var u := float(i) / float(segs)
		var x := lerpf(-hw, hw, u)
		var bump := sin(x * 0.09 + rect.position.x * 0.03) * (3.2 if surface == "mud" else 0.8)
		pts.append(Vector2(x, -hh + bump))
	pts.append(Vector2(hw, hh))
	pts.append(Vector2(-hw, hh))
	poly.polygon = pts
	sb.add_child(poly)

	# Subtle pale-gray rim highlight on top surface so terrain reads crisply
	var rim := Line2D.new()
	rim.width = 2.0
	rim.default_color = Color(minf(shade + 0.14, 0.36), minf(shade + 0.14, 0.36), minf(shade + 0.14, 0.36), 0.75)
	var rim_pts := PackedVector2Array()
	for i in range(segs + 1):
		rim_pts.append(pts[i])
	rim.points = rim_pts
	sb.add_child(rim)

	if with_occluder:
		add_occluder_rect(sb, Rect2(-rect.size * 0.5, rect.size))

	parent.add_child(sb)
	return sb

static func add_rubber_tree(parent: Node, pos: Vector2, sx: float, sy: float, shade: float, with_cup: bool = true, with_occluder: bool = false, pure_fg: bool = false) -> Node2D:
	var n := Node2D.new()
	n.position = pos
	n.scale = Vector2(sx, sy)
	var col := Color(0.0, 0.0, 0.0, 1.0) if pure_fg else Color(shade, shade, shade, 1.0)

	var trunk := Polygon2D.new()
	trunk.color = col
	trunk.polygon = PackedVector2Array([
		Vector2(-24, 0), Vector2(-17, -140), Vector2(-14, -360), Vector2(-18, -540),
		Vector2(18, -540), Vector2(14, -340), Vector2(18, -140), Vector2(28, 0)
	])
	if pure_fg:
		trunk.light_mask = 0
	n.add_child(trunk)

	# Spreading upper branches & foliage silhouettes
	var branch_l := Polygon2D.new()
	branch_l.color = col
	branch_l.polygon = PackedVector2Array([
		Vector2(-12, -370), Vector2(-110, -470), Vector2(-155, -490), Vector2(-130, -515),
		Vector2(-60, -475), Vector2(-10, -425)
	])
	if pure_fg:
		branch_l.light_mask = 0
	n.add_child(branch_l)

	var branch_r := Polygon2D.new()
	branch_r.color = col
	branch_r.polygon = PackedVector2Array([
		Vector2(12, -390), Vector2(95, -485), Vector2(148, -510), Vector2(130, -535),
		Vector2(55, -490), Vector2(10, -440)
	])
	if pure_fg:
		branch_r.light_mask = 0
	n.add_child(branch_r)

	# Rubber latex tapping cut & hanging cup
	if with_cup:
		var cut := Line2D.new()
		cut.width = 2.5
		cut.default_color = Color(minf(shade + 0.25, 0.55), minf(shade + 0.25, 0.55), minf(shade + 0.25, 0.55), 0.85)
		cut.points = PackedVector2Array([Vector2(-15, -135), Vector2(12, -110), Vector2(22, -104)])
		if pure_fg:
			cut.light_mask = 0
		n.add_child(cut)

		var cup := Polygon2D.new()
		cup.color = col.lightened(0.05) if not pure_fg else Color(0, 0, 0, 1)
		cup.polygon = PackedVector2Array([
			Vector2(14, -104), Vector2(36, -104), Vector2(32, -82), Vector2(18, -82)
		])
		if pure_fg:
			cup.light_mask = 0
		n.add_child(cup)

	if with_occluder:
		add_occluder_rect(n, Rect2(-14, -480, 28, 480))

	parent.add_child(n)
	return n

static func add_stilt_house(parent: Node, pos: Vector2, sc: float, shade: float) -> Node2D:
	var n := Node2D.new()
	n.position = pos
	n.scale = Vector2(sc, sc)
	var col := Color(shade, shade, shade, 1.0)
	var hi := Color(minf(shade + 0.14, 0.48), minf(shade + 0.14, 0.48), minf(shade + 0.14, 0.48), 0.8)

	# Stilts
	for sx in [-86.0, -34.0, 34.0, 86.0]:
		var st := Polygon2D.new()
		st.color = col
		st.polygon = PackedVector2Array([Vector2(sx - 5, 0), Vector2(sx + 5, 0), Vector2(sx + 5, -95), Vector2(sx - 5, -95)])
		n.add_child(st)

	# House body
	var body := Polygon2D.new()
	body.color = col
	body.polygon = PackedVector2Array([
		Vector2(-98, -90), Vector2(98, -90), Vector2(98, -195), Vector2(-98, -195)
	])
	n.add_child(body)

	# Pitched kampung atap roof
	var roof := Polygon2D.new()
	roof.color = Color(maxf(shade - 0.04, 0.0), maxf(shade - 0.04, 0.0), maxf(shade - 0.04, 0.0), 1.0)
	roof.polygon = PackedVector2Array([
		Vector2(-128, -188), Vector2(0, -278), Vector2(128, -188), Vector2(114, -176), Vector2(0, -252), Vector2(-114, -176)
	])
	n.add_child(roof)

	# Faint doorway & shuttered window glow lines
	var win := Polygon2D.new()
	win.color = hi
	win.polygon = PackedVector2Array([Vector2(-58, -152), Vector2(-24, -152), Vector2(-24, -120), Vector2(-58, -120)])
	n.add_child(win)

	var door := Polygon2D.new()
	door.color = Color(0.02, 0.02, 0.02, 1.0)
	door.polygon = PackedVector2Array([Vector2(22, -162), Vector2(58, -162), Vector2(58, -92), Vector2(22, -92)])
	n.add_child(door)

	parent.add_child(n)
	return n

static func add_kapal_korek(parent: Node, pos: Vector2, sc: float, shade: float) -> Node2D:
	var n := Node2D.new()
	n.position = pos
	n.scale = Vector2(sc, sc)
	var col := Color(shade, shade, shade, 1.0)
	var line_c := Color(minf(shade + 0.12, 0.42), minf(shade + 0.12, 0.42), minf(shade + 0.12, 0.42), 0.85)

	# Pontoon hull
	var hull := Polygon2D.new()
	hull.color = col
	hull.polygon = PackedVector2Array([
		Vector2(-220, 0), Vector2(260, 0), Vector2(280, -44), Vector2(-200, -44)
	])
	n.add_child(hull)

	# Main dredge factory shed
	var shed := Polygon2D.new()
	shed.color = col
	shed.polygon = PackedVector2Array([
		Vector2(-60, -44), Vector2(210, -44), Vector2(210, -210), Vector2(75, -268), Vector2(-60, -210)
	])
	n.add_child(shed)

	# Front A-Frame Gantry & Bucket Ladder Arm (iconic Kapal Korek!)
	var gantry := Line2D.new()
	gantry.width = 12.0
	gantry.default_color = col
	gantry.points = PackedVector2Array([
		Vector2(-150, -40), Vector2(-250, -310), Vector2(-60, -210)
	])
	n.add_child(gantry)

	var arm := Polygon2D.new()
	arm.color = col
	arm.polygon = PackedVector2Array([
		Vector2(-380, -90), Vector2(-45, -205), Vector2(-35, -165), Vector2(-365, -52)
	])
	n.add_child(arm)

	# Suspension cables
	for cy in [-290.0, -250.0]:
		var cab := Line2D.new()
		cab.width = 2.5
		cab.default_color = line_c
		cab.points = PackedVector2Array([Vector2(-248, -305), Vector2(-355, -80), Vector2(210, cy)])
		n.add_child(cab)

	parent.add_child(n)
	return n

static func add_gear_wheel(parent: Node, pos: Vector2, radius: float, teeth: int, shade: float) -> Node2D:
	var g := Node2D.new()
	g.position = pos
	var col := Color(shade, shade, shade, 1.0)
	var pts := PackedVector2Array()
	var steps := teeth * 2
	for i in range(steps):
		var a := float(i) / float(steps) * TAU
		var r := radius * (1.14 if i % 2 == 0 else 0.92)
		pts.append(Vector2(cos(a) * r, sin(a) * r))
	var poly := Polygon2D.new()
	poly.color = col
	poly.polygon = pts
	g.add_child(poly)

	var hole := Polygon2D.new()
	hole.color = Color(minf(shade + 0.16, 0.45), minf(shade + 0.16, 0.45), minf(shade + 0.16, 0.45), 0.85)
	var hpts := PackedVector2Array()
	for i in range(12):
		var a := float(i) / 12.0 * TAU
		hpts.append(Vector2(cos(a) * radius * 0.34, sin(a) * radius * 0.34))
	hole.polygon = hpts
	g.add_child(hole)
	parent.add_child(g)
	return g

static func add_colonial_shophouse(parent: Node, pos: Vector2, sc: float, shade: float) -> Node2D:
	var n := Node2D.new()
	n.position = pos
	n.scale = Vector2(sc, sc)
	var col := Color(shade, shade, shade, 1.0)
	var win_c := Color(minf(shade + 0.16, 0.42), minf(shade + 0.16, 0.42), minf(shade + 0.16, 0.42), 0.75)

	var body := Polygon2D.new()
	body.color = col
	body.polygon = PackedVector2Array([
		Vector2(-120, 0), Vector2(120, 0), Vector2(120, -290), Vector2(0, -345), Vector2(-120, -290)
	])
	n.add_child(body)

	# 3 Shuttered upper windows (heritage rumah kedai)
	for wx in [-72.0, 0.0, 72.0]:
		var w := Polygon2D.new()
		w.color = win_c
		w.polygon = PackedVector2Array([
			Vector2(wx - 20, -245), Vector2(wx + 20, -245),
			Vector2(wx + 20, -172), Vector2(wx - 20, -172)
		])
		n.add_child(w)

	# Kaki lima awning & arches
	var awning := Polygon2D.new()
	awning.color = Color(maxf(shade - 0.04, 0.0), maxf(shade - 0.04, 0.0), maxf(shade - 0.04, 0.0), 1.0)
	awning.polygon = PackedVector2Array([
		Vector2(-132, -126), Vector2(132, -126), Vector2(140, -104), Vector2(-140, -104)
	])
	n.add_child(awning)

	parent.add_child(n)
	return n

static func add_ktm_bridge_bg(parent: Node, start_x: float, end_x: float, y_pos: float, shade: float) -> Node2D:
	var n := Node2D.new()
	var col := Color(shade, shade, shade, 1.0)
	var top_beam := Line2D.new()
	top_beam.width = 10.0
	top_beam.default_color = col
	top_beam.points = PackedVector2Array([Vector2(start_x, y_pos - 110), Vector2(end_x, y_pos - 110)])
	n.add_child(top_beam)

	var bot_beam := Line2D.new()
	bot_beam.width = 14.0
	bot_beam.default_color = col
	bot_beam.points = PackedVector2Array([Vector2(start_x, y_pos), Vector2(end_x, y_pos)])
	n.add_child(bot_beam)

	var truss := Line2D.new()
	truss.width = 6.0
	truss.default_color = col
	var pts := PackedVector2Array()
	var x := start_x
	var up := false
	while x <= end_x:
		pts.append(Vector2(x, y_pos - 110.0 if up else y_pos))
		up = not up
		x += 85.0
	truss.points = pts
	n.add_child(truss)
	parent.add_child(n)
	return n

static func add_wayang_filigree(parent: Node, pos: Vector2, flip_x: bool = false) -> Node2D:
	var n := Node2D.new()
	n.position = pos
	if flip_x:
		n.scale.x = -1.0
	# Pure pitch-black foreground Wayang Kulit floral scroll border (light_mask = 0)
	var curl := Line2D.new()
	curl.width = 14.0
	curl.default_color = Color(0.0, 0.0, 0.0, 1.0)
	curl.light_mask = 0
	var pts := PackedVector2Array()
	for i in range(28):
		var t := float(i) / 27.0
		var x := t * 240.0 + sin(t * TAU * 2.0) * 28.0
		var y := -120.0 + cos(t * PI * 1.5) * 95.0 + t * 80.0
		pts.append(Vector2(x, y))
	curl.points = pts
	n.add_child(curl)
	parent.add_child(n)
	return n

static func add_water_surface(parent: Node, rect: Rect2, electric: bool = false) -> ColorRect:
	var wr := ColorRect.new()
	wr.position = rect.position
	wr.size = rect.size
	wr.z_index = 12
	wr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var mat := ShaderMaterial.new()
	mat.shader = load("res://shaders/water_reflection.gdshader")
	mat.set_shader_parameter("electric_glow", 1.0 if electric else 0.0)
	wr.material = mat
	parent.add_child(wr)
	return wr

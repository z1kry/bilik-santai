class_name PelitaLantern
extends Node2D

var point_light: PointLight2D
var lantern_body: Polygon2D
var flame_poly: Polygon2D
var noise: FastNoiseLite
var _t: float = 0.0

var is_carried: bool = true
var is_hidden: bool = false
var vel: Vector2 = Vector2.ZERO

func _ready() -> void:
	noise = FastNoiseLite.new()
	noise.noise_type = FastNoiseLite.TYPE_SIMPLEX
	noise.frequency = 3.2

	# Procedural radial GradientTexture2D for soft pelita glow
	var grad := Gradient.new()
	grad.offsets = PackedFloat32Array([0.0, 0.35, 0.72, 1.0])
	grad.colors = PackedColorArray([
		Color(0.92, 0.92, 0.92, 1.0),
		Color(0.68, 0.68, 0.68, 0.85),
		Color(0.28, 0.28, 0.28, 0.32),
		Color(0.0, 0.0, 0.0, 0.0),
	])
	var gtex := GradientTexture2D.new()
	gtex.gradient = grad
	gtex.fill = GradientTexture2D.FILL_RADIAL
	gtex.fill_from = Vector2(0.5, 0.5)
	gtex.fill_to = Vector2(0.5, 0.0)
	gtex.width = 256
	gtex.height = 256

	point_light = PointLight2D.new()
	point_light.texture = gtex
	point_light.texture_scale = 2.45
	point_light.energy = 1.0
	point_light.shadow_enabled = true
	point_light.shadow_filter = PointLight2D.SHADOW_FILTER_PCF5
	point_light.shadow_filter_smooth = 2.0
	point_light.shadow_color = Color(0.0, 0.0, 0.0, 0.88)
	add_child(point_light)

	# Crisp procedural oil lantern silhouette (pelita)
	lantern_body = Polygon2D.new()
	lantern_body.color = Color(0.05, 0.05, 0.05, 1.0)
	lantern_body.polygon = PackedVector2Array([
		Vector2(-4, -10), Vector2(4, -10), Vector2(6, -6),
		Vector2(6, 5), Vector2(8, 8), Vector2(-8, 8),
		Vector2(-6, 5), Vector2(-6, -6)
	])
	add_child(lantern_body)

	flame_poly = Polygon2D.new()
	flame_poly.color = Color(0.90, 0.90, 0.90, 1.0)
	flame_poly.polygon = PackedVector2Array([
		Vector2(0, -6), Vector2(3, -1), Vector2(2, 3),
		Vector2(-2, 3), Vector2(-3, -1)
	])
	add_child(flame_poly)

func set_hidden_mode(hidden: bool) -> void:
	is_hidden = hidden

func _process(delta: float) -> void:
	_t += delta * 6.5
	var n1 := noise.get_noise_1d(_t) # -1..1
	var n2 := noise.get_noise_1d(_t + 91.7)
	var base_energy := 0.22 if is_hidden else 1.0
	var base_scale := 0.85 if is_hidden else 2.45
	point_light.energy = base_energy * lerpf(0.85, 1.15, (n1 + 1.0) * 0.5)
	point_light.texture_scale = base_scale * lerpf(0.95, 1.05, (n2 + 1.0) * 0.5)
	flame_poly.scale = Vector2(1.0, lerpf(0.82, 1.18, (n1 + 1.0) * 0.5))
	flame_poly.visible = not is_hidden

extends Node2D

signal subuh_progress(v: float)
signal ending_finished()

var pair_node: Node2D
var title_lbl: Label
var sub_lbl: Label
var _t: float = 0.0
var _emitted: bool = false

func _ready() -> void:
	# Pale monochrome Subuh (dawn) sky & distant kampung house silhouette
	Silhouettes.add_backlit_sky(self, 1600.0, 0.42, 0.80, 0.56)
	Silhouettes.add_fog_layer(self, 0.15, 340.0, 1600.0, 260.0, 0.01, 0.22, 0.84, -10)
	Silhouettes.add_solid_platform(self, Rect2(-200, 560, 1800, 220), 0.16, "mud", false)
	Silhouettes.add_stilt_house(self, Vector2(1010, 565), 0.85, 0.24)

	var cam := Camera2D.new()
	cam.position = Vector2(640, 360)
	add_child(cam)
	cam.make_current()

	# Two silhouetted children walking hand-in-hand toward the kampung house!
	pair_node = Node2D.new()
	pair_node.position = Vector2(210, 560)
	_build_child_figure(pair_node, -14.0, 1.0)
	_build_child_figure(pair_node, 16.0, 0.82)
	var hand_link := Line2D.new()
	hand_link.width = 4.0
	hand_link.default_color = Color(0.08, 0.08, 0.08, 1.0)
	hand_link.points = PackedVector2Array([Vector2(-8, -26), Vector2(12, -22)])
	pair_node.add_child(hand_link)
	add_child(pair_node)

	var cl := CanvasLayer.new()
	cl.layer = 60
	add_child(cl)

	title_lbl = Label.new()
	title_lbl.text = "S E N J A"
	title_lbl.position = Vector2(140, 175)
	title_lbl.size = Vector2(1000, 80)
	title_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	title_lbl.add_theme_font_size_override("font_size", 64)
	title_lbl.add_theme_color_override("font_color", Color(0.10, 0.10, 0.10, 1.0))
	title_lbl.modulate.a = 0.0
	cl.add_child(title_lbl)

	sub_lbl = Label.new()
	sub_lbl.text = "Subuh breaks — safely home beyond waktu senja."
	sub_lbl.position = Vector2(140, 260)
	sub_lbl.size = Vector2(1000, 36)
	sub_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	sub_lbl.add_theme_font_size_override("font_size", 18)
	sub_lbl.add_theme_color_override("font_color", Color(0.16, 0.16, 0.16, 0.9))
	sub_lbl.modulate.a = 0.0
	cl.add_child(sub_lbl)

func _build_child_figure(parent: Node2D, ox: float, sc: float) -> void:
	var n := Node2D.new()
	n.position = Vector2(ox, 0)
	n.scale = Vector2(sc, sc)
	var body := Polygon2D.new()
	body.color = Color(0.08, 0.08, 0.08, 1.0)
	body.polygon = PackedVector2Array([Vector2(-8, -42), Vector2(8, -42), Vector2(11, -8), Vector2(-11, -8)])
	n.add_child(body)
	var head := Polygon2D.new()
	head.color = Color(0.08, 0.08, 0.08, 1.0)
	head.position = Vector2(0, -50)
	head.polygon = PackedVector2Array([Vector2(-9, 6), Vector2(-10, -8), Vector2(0, -13), Vector2(10, -8), Vector2(9, 6)])
	n.add_child(head)
	parent.add_child(n)

func _process(delta: float) -> void:
	_t += delta
	# Lift dark mist smoothly into pale Subuh dawn!
	subuh_progress.emit(clampf(_t / 4.5, 0.0, 0.50))

	# Two children walk gently hand-in-hand toward the kampung stilt house
	pair_node.position.x = minf(915.0, pair_node.position.x + delta * 58.0)
	pair_node.position.y = 560.0 - absf(sin(_t * 6.5)) * 2.5

	if _t > 2.2:
		var a := clampf((_t - 2.2) / 2.2, 0.0, 1.0)
		title_lbl.modulate.a = a
		sub_lbl.modulate.a = a

	if _t > 9.5 and not _emitted:
		_emitted = true
		ending_finished.emit()

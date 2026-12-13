class_name PostProcessOverlay
extends CanvasLayer

var rect: ColorRect
var mat: ShaderMaterial

func _ready() -> void:
	layer = 100
	rect = ColorRect.new()
	rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	mat = ShaderMaterial.new()
	mat.shader = load("res://shaders/monochrome_grain.gdshader")
	rect.material = mat
	add_child(rect)

func set_flash(intensity: float) -> void:
	if mat != null:
		mat.set_shader_parameter("flash_intensity", clampf(intensity, 0.0, 1.0))

func set_subuh_lift(v: float) -> void:
	if mat != null:
		mat.set_shader_parameter("subuh_lift", clampf(v, 0.0, 0.55))

func set_fade_black(v: float) -> void:
	if mat != null:
		mat.set_shader_parameter("fade_black", clampf(v, 0.0, 1.0))

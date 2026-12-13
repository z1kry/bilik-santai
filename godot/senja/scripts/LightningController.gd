class_name LightningController
extends Node

signal flash_changed(intensity: float)

var enabled: bool = false
var min_interval: float = 5.5
var max_interval: float = 12.0

var _next_timer: float = 3.2
var _phase: int = 0
var _phase_t: float = 0.0
var _thunder_delay: float = -1.0
var _current_flash: float = 0.0

func configure(is_enabled: bool, min_sec: float = 5.5, max_sec: float = 12.0) -> void:
	enabled = is_enabled
	min_interval = min_sec
	max_interval = max_sec
	_phase = 0
	_current_flash = 0.0
	_thunder_delay = -1.0
	_next_timer = randf_range(1.8, min_interval)
	flash_changed.emit(0.0)

func trigger_strike() -> void:
	_phase = 1
	_phase_t = 0.0
	_thunder_delay = randf_range(0.55, 1.35)

func _process(delta: float) -> void:
	if _thunder_delay > 0.0:
		_thunder_delay -= delta
		if _thunder_delay <= 0.0:
			AudioEngine.play_sfx("thunder")

	if _phase > 0:
		_phase_t += delta
		# Realistic double-flicker lightning envelope
		if _phase == 1:
			_current_flash = lerpf(0.0, 0.85, clampf(_phase_t / 0.05, 0.0, 1.0))
			if _phase_t >= 0.07:
				_phase = 2
				_phase_t = 0.0
		elif _phase == 2:
			_current_flash = lerpf(0.85, 0.14, clampf(_phase_t / 0.09, 0.0, 1.0))
			if _phase_t >= 0.11:
				_phase = 3
				_phase_t = 0.0
		elif _phase == 3:
			_current_flash = lerpf(0.14, 0.98, clampf(_phase_t / 0.05, 0.0, 1.0))
			if _phase_t >= 0.09:
				_phase = 4
				_phase_t = 0.0
		elif _phase == 4:
			_current_flash = lerpf(0.98, 0.0, clampf(_phase_t / 0.34, 0.0, 1.0))
			if _phase_t >= 0.36:
				_phase = 0
				_current_flash = 0.0
		flash_changed.emit(_current_flash)
		return

	if not enabled:
		return

	_next_timer -= delta
	if _next_timer <= 0.0:
		_next_timer = randf_range(min_interval, max_interval)
		trigger_strike()

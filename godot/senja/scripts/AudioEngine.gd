extends Node

const SAMPLE_RATE := 22050.0

var amb_player: AudioStreamPlayer
var amb_pb: AudioStreamGeneratorPlayback
var ent_player: AudioStreamPlayer
var ent_pb: AudioStreamGeneratorPlayback

var sfx_pool: Array[AudioStreamPlayer] = []
var sfx_cache: Dictionary = {}

var profile: String = "kebun" # kebun, swamp, dredge, storm, shadow, subuh
var threat_target: float = 0.0
var threat_current: float = 0.0
var amb_db_current: float = -5.0
var ent_db_current: float = -80.0
var underwater_active: bool = false

# Continuous oscillator phases for real-time AudioStreamGenerator synthesis
var _t_amb: float = 0.0
var _t_ent: float = 0.0
var _lp_wind: float = 0.0
var _lp_rain: float = 0.0
var _creak_timer: float = 2.0
var _creak_env: float = 0.0
var _zink_pop_env: float = 0.0
var _zink_pop_phase: float = 0.0
var _audio_started: bool = false

func _ready() -> void:
	_ensure_buses()
	_setup_generators()
	_setup_sfx_pool()
	_synthesize_sfx_bank()

func _ensure_buses() -> void:
	# Ensure all 4 buses exist even if loaded headless
	if AudioServer.get_bus_index("Ambience") == -1:
		var idx := AudioServer.bus_count
		AudioServer.add_bus(idx)
		AudioServer.set_bus_name(idx, "Ambience")
		var lp := AudioEffectLowPassFilter.new()
		lp.cutoff_hz = 600.0
		AudioServer.add_bus_effect(idx, lp)
		AudioServer.set_bus_effect_enabled(idx, 0, false)
	if AudioServer.get_bus_index("Entities") == -1:
		var idx := AudioServer.bus_count
		AudioServer.add_bus(idx)
		AudioServer.set_bus_name(idx, "Entities")
		var rev := AudioEffectReverb.new()
		rev.room_size = 0.85
		rev.wet = 0.48
		AudioServer.add_bus_effect(idx, rev)
	if AudioServer.get_bus_index("SFX") == -1:
		var idx := AudioServer.bus_count
		AudioServer.add_bus(idx)
		AudioServer.set_bus_name(idx, "SFX")

func _setup_generators() -> void:
	amb_player = AudioStreamPlayer.new()
	var ag := AudioStreamGenerator.new()
	ag.mix_rate = SAMPLE_RATE
	ag.buffer_length = 0.24
	amb_player.stream = ag
	amb_player.bus = &"Ambience"
	add_child(amb_player)

	ent_player = AudioStreamPlayer.new()
	var eg := AudioStreamGenerator.new()
	eg.mix_rate = SAMPLE_RATE
	eg.buffer_length = 0.24
	ent_player.stream = eg
	ent_player.bus = &"Entities"
	add_child(ent_player)

func _setup_sfx_pool() -> void:
	for i in range(6):
		var p := AudioStreamPlayer.new()
		p.bus = &"SFX"
		add_child(p)
		sfx_pool.append(p)

func unlock_audio() -> void:
	if _audio_started:
		return
	_audio_started = true
	if not amb_player.playing:
		amb_player.play()
		amb_pb = amb_player.get_stream_playback() as AudioStreamGeneratorPlayback
	if not ent_player.playing:
		ent_player.play()
		ent_pb = ent_player.get_stream_playback() as AudioStreamGeneratorPlayback

func set_ambience_profile(prof: String) -> void:
	profile = prof

func set_threat_proximity(intensity: float) -> void:
	threat_target = clampf(intensity, 0.0, 1.0)

func set_underwater(active: bool) -> void:
	if underwater_active == active:
		return
	underwater_active = active
	var idx := AudioServer.get_bus_index("Ambience")
	if idx != -1 and AudioServer.get_bus_effect_count(idx) > 0:
		AudioServer.set_bus_effect_enabled(idx, 0, active)

func create_spatial_spirit_hum() -> AudioStreamPlayer2D:
	var sp := AudioStreamPlayer2D.new()
	sp.bus = &"Entities"
	sp.max_distance = 520.0
	sp.volume_db = -8.0
	if sfx_cache.has("spirit_hum"):
		sp.stream = sfx_cache["spirit_hum"]
	return sp

func play_sfx(kind: String, pitch_jitter: float = 0.08) -> void:
	unlock_audio()
	if not sfx_cache.has(kind):
		return
	for p in sfx_pool:
		if not p.playing:
			p.stream = sfx_cache[kind]
			p.pitch_scale = randf_range(1.0 - pitch_jitter, 1.0 + pitch_jitter)
			p.play()
			return
	sfx_pool[0].stream = sfx_cache[kind]
	sfx_pool[0].pitch_scale = randf_range(1.0 - pitch_jitter, 1.0 + pitch_jitter)
	sfx_pool[0].play()

func _process(delta: float) -> void:
	if not _audio_started:
		return

	# Dynamic Silence-Drop: drop Ambience to -80 dB over 0.4s when threatened, restore over 2.5s when safe
	var amb_goal := -80.0 if threat_target > 0.12 else (-10.0 if profile == "subuh" else -5.0)
	var ent_goal := lerpf(-80.0, -6.0, threat_target)
	if amb_goal < amb_db_current:
		amb_db_current = move_toward(amb_db_current, amb_goal, delta * (75.0 / 0.4))
	else:
		amb_db_current = move_toward(amb_db_current, amb_goal, delta * (75.0 / 2.5))
	ent_db_current = move_toward(ent_db_current, ent_goal, delta * 90.0)
	threat_current = move_toward(threat_current, threat_target, delta * 2.5)

	var amb_idx := AudioServer.get_bus_index("Ambience")
	if amb_idx != -1:
		AudioServer.set_bus_volume_db(amb_idx, amb_db_current)
	var ent_idx := AudioServer.get_bus_index("Entities")
	if ent_idx != -1:
		AudioServer.set_bus_volume_db(ent_idx, ent_db_current)

	_fill_ambience()
	_fill_entities()

func _fill_ambience() -> void:
	if amb_pb == null:
		return
	var frames := mini(amb_pb.get_frames_available(), 1024)
	if frames <= 0:
		return
	var dt := 1.0 / SAMPLE_RATE
	var cicada_amt := 0.22 if profile in ["kebun", "swamp"] else (0.08 if profile == "subuh" else 0.0)
	var rain_amt := 0.34 if profile == "storm" else (0.12 if profile == "dredge" else 0.04)
	var wind_amt := 0.26 if profile in ["storm", "shadow", "dredge"] else 0.16

	for _i in range(frames):
		_t_amb += dt
		var s := 0.0
		var rnd := randf_range(-1.0, 1.0)

		# Low rolling wind swell
		_lp_wind += (rnd - _lp_wind) * 0.025
		var wind_swell := 0.55 + 0.45 * sin(_t_amb * 0.42)
		s += _lp_wind * wind_swell * wind_amt

		# Malaysian cicadas (riang-riang 4.2-5.8 kHz AM-modulated chorus)
		if cicada_amt > 0.0:
			var am := 0.5 + 0.5 * sin(_t_amb * TAU * 18.5)
			var swell := 0.65 + 0.35 * sin(_t_amb * 1.1)
			var c1 := sin(_t_amb * TAU * 4480.0)
			var c2 := sin(_t_amb * TAU * 5320.0)
			s += (c1 * 0.55 + c2 * 0.45) * am * swell * cicada_amt * 0.22

		# Monsoon rain on zink roof (filtered noise + metallic resonant droplet pops)
		if rain_amt > 0.0:
			_lp_rain += (rnd - _lp_rain) * 0.28
			var hp_rain := rnd - _lp_rain
			s += hp_rain * rain_amt * 0.32
			if randf() < (0.0014 if profile == "storm" else 0.0003):
				_zink_pop_env = 0.35
			if _zink_pop_env > 0.001:
				_zink_pop_phase += dt * TAU * 1680.0
				s += sin(_zink_pop_phase) * _zink_pop_env * rain_amt
				_zink_pop_env *= 0.96

		s = clampf(s, -0.85, 0.85)
		amb_pb.push_frame(Vector2(s, s))

func _fill_entities() -> void:
	if ent_pb == null:
		return
	var frames := mini(ent_pb.get_frames_available(), 1024)
	if frames <= 0:
		return
	var dt := 1.0 / SAMPLE_RATE

	for _i in range(frames):
		_t_ent += dt
		# Distorted low rebab minor-second drone (110 Hz + 116.54 Hz)
		var bow := 0.65 + 0.35 * sin(_t_ent * 2.1)
		var d1 := sin(_t_ent * TAU * 110.0) + 0.4 * sin(_t_ent * TAU * 220.0)
		var d2 := sin(_t_ent * TAU * 116.54) + 0.35 * sin(_t_ent * TAU * 233.08)
		var rebab := tanh((d1 + d2) * 1.35) * 0.28 * bow

		# Groaning rubber-tree wooden creaks
		_creak_timer -= dt
		if _creak_timer <= 0.0:
			_creak_timer = randf_range(1.6, 3.8)
			_creak_env = 0.45
		var creak := 0.0
		if _creak_env > 0.001:
			var f_creak := 68.0 + 34.0 * sin(_t_ent * 5.2)
			creak = sin(_t_ent * TAU * f_creak) * _creak_env * 0.32
			_creak_env *= 0.9992

		var out_l := clampf(rebab + creak, -0.85, 0.85)
		var out_r := clampf(rebab * 0.92 - creak * 0.85, -0.85, 0.85)
		ent_pb.push_frame(Vector2(out_l, out_r))

# ─── Procedural In-Memory SFX Synthesizer (Zero External Audio Files!) ──
func _make_wav(samples: PackedFloat32Array, loop: bool = false) -> AudioStreamWAV:
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = int(SAMPLE_RATE)
	wav.stereo = false
	if loop:
		wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
		wav.loop_begin = 0
		wav.loop_end = samples.size()
	var bytes := PackedByteArray()
	bytes.resize(samples.size() * 2)
	for i in range(samples.size()):
		var v := clampi(int(samples[i] * 32767.0), -32768, 32767)
		bytes[i * 2] = v & 0xFF
		bytes[i * 2 + 1] = (v >> 8) & 0xFF
	wav.data = bytes
	return wav

func _synthesize_sfx_bank() -> void:
	# Mud footstep
	sfx_cache["step_mud"] = _gen_noise_burst(0.09, 0.14, 180.0, 0.35)
	# Wood footstep
	sfx_cache["step_wood"] = _gen_tone_thump(0.07, 210.0, 95.0, 0.42)
	# Water splash step
	sfx_cache["step_water"] = _gen_noise_burst(0.16, 0.42, 620.0, 0.38)
	# Iron footstep
	sfx_cache["step_iron"] = _gen_metallic(0.12, 820.0, 1240.0, 0.36)
	# Metallic jerat boar-trap snap
	sfx_cache["trap_snap"] = _gen_metallic(0.28, 1180.0, 2640.0, 0.82)
	# Bamboo crack
	sfx_cache["bamboo_crack"] = _gen_tone_thump(0.18, 520.0, 140.0, 0.65)
	# Lever switch clunk
	sfx_cache["lever"] = _gen_metallic(0.22, 420.0, 680.0, 0.55)
	# Electric floodwater arc zap
	sfx_cache["zap"] = _gen_electric_zap(0.32)
	# Rolling procedural thunder rumble
	sfx_cache["thunder"] = _gen_thunder(1.85)
	# Sudden dissonant death sting
	sfx_cache["death"] = _gen_death_sting(0.68)
	# Thread sever chime (Act 5 Dalang)
	sfx_cache["thread_sever"] = _gen_metallic(0.45, 740.0, 1110.0, 0.62)
	# Torch pass soft wooden chime
	sfx_cache["torch_pass"] = _gen_tone_thump(0.35, 330.0, 495.0, 0.48)
	# Looping eerie spirit hum for Floaters (AudioStreamPlayer2D)
	sfx_cache["spirit_hum"] = _gen_spirit_hum(1.5)

func _gen_noise_burst(dur: float, lp_k: float, tone_hz: float, gain: float) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var arr := PackedFloat32Array()
	arr.resize(n)
	var lp := 0.0
	for i in range(n):
		var t := float(i) / SAMPLE_RATE
		var env := exp(-t * (6.5 / dur))
		var r := randf_range(-1.0, 1.0)
		lp += (r - lp) * lp_k
		arr[i] = (lp * 0.75 + sin(t * TAU * tone_hz) * 0.25) * env * gain
	return _make_wav(arr)

func _gen_tone_thump(dur: float, f0: float, f1: float, gain: float) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var arr := PackedFloat32Array()
	arr.resize(n)
	var ph := 0.0
	for i in range(n):
		var u := float(i) / float(n)
		var f := lerpf(f0, f1, u)
		ph += TAU * f / SAMPLE_RATE
		var env := (1.0 - u) * exp(-u * 4.5)
		arr[i] = (sin(ph) + randf_range(-0.2, 0.2) * (1.0 - u)) * env * gain
	return _make_wav(arr)

func _gen_metallic(dur: float, f1: float, f2: float, gain: float) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var arr := PackedFloat32Array()
	arr.resize(n)
	for i in range(n):
		var t := float(i) / SAMPLE_RATE
		var env := exp(-t * (5.5 / dur))
		var sig := sin(t * TAU * f1) * 0.5 + sin(t * TAU * f2) * 0.35 + randf_range(-0.3, 0.3) * exp(-t * 25.0)
		arr[i] = clampf(sig * env * gain, -0.95, 0.95)
	return _make_wav(arr)

func _gen_electric_zap(dur: float) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var arr := PackedFloat32Array()
	arr.resize(n)
	for i in range(n):
		var t := float(i) / SAMPLE_RATE
		var env := exp(-t * 6.0)
		var buzz := 1.0 if sin(t * TAU * 120.0) > 0.0 else -1.0
		var crack := randf_range(-1.0, 1.0)
		arr[i] = (buzz * 0.45 + crack * 0.55) * env * 0.65
	return _make_wav(arr)

func _gen_thunder(dur: float) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var arr := PackedFloat32Array()
	arr.resize(n)
	var lp := 0.0
	for i in range(n):
		var t := float(i) / SAMPLE_RATE
		var u := t / dur
		var env := clampf(t / 0.12, 0.0, 1.0) * pow(1.0 - u, 1.8) * (0.7 + 0.3 * sin(t * 11.0))
		lp += (randf_range(-1.0, 1.0) - lp) * 0.04
		var sub := sin(t * TAU * (48.0 - u * 16.0)) * 0.45
		arr[i] = clampf((lp * 1.4 + sub) * env * 0.78, -0.95, 0.95)
	return _make_wav(arr)

func _gen_death_sting(dur: float) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var arr := PackedFloat32Array()
	arr.resize(n)
	for i in range(n):
		var t := float(i) / SAMPLE_RATE
		var env := exp(-t * 4.2)
		var sig := sin(t * TAU * 92.0) + sin(t * TAU * 97.5) + sin(t * TAU * 195.0) * 0.6
		arr[i] = tanh(sig * 1.5) * env * 0.75
	return _make_wav(arr)

func _gen_spirit_hum(dur: float) -> AudioStreamWAV:
	var n := int(dur * SAMPLE_RATE)
	var arr := PackedFloat32Array()
	arr.resize(n)
	for i in range(n):
		var t := float(i) / SAMPLE_RATE
		var vibr := sin(t * TAU * 4.0) * 8.0
		arr[i] = (sin(t * TAU * (290.0 + vibr)) * 0.45 + sin(t * TAU * 308.0) * 0.35) * 0.35
	return _make_wav(arr, true)

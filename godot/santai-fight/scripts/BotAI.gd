extends RefCounted
class_name BotAI

var _decision_timer: float = 0.0
var _desired_move: float = 0.0
var _hold_block: bool = false

func compute_input(dt: float, me: Fighter, enemy: Fighter) -> Dictionary:
	var out: Dictionary = {
		"moveX": _desired_move,
		"block": _hold_block,
		"jump": false,
		"punch": false,
		"kick": false,
		"special": false,
	}
	if me == null or enemy == null:
		return out

	_decision_timer -= dt
	var dist := absf(enemy.global_position.x - me.global_position.x)
	var dir_to_enemy := 1.0 if enemy.global_position.x > me.global_position.x else -1.0

	# Reactive block against incoming close attacks
	if enemy.state in [Fighter.State.PUNCH, Fighter.State.KICK, Fighter.State.SUPER] and dist < 2.5:
		if _decision_timer <= 0.0:
			_hold_block = randf() < 0.48
			_desired_move = 0.0
			_decision_timer = 0.24
		out["block"] = _hold_block
		out["moveX"] = 0.0
		return out

	if _decision_timer <= 0.0:
		_hold_block = false
		_decision_timer = randf_range(0.18, 0.34)

		if me.super_meter >= Fighter.MAX_SUPER and dist < 2.65:
			out["special"] = true
			_desired_move = 0.0
		elif dist > 2.35:
			_desired_move = dir_to_enemy * randf_range(0.75, 1.0)
			if randf() < 0.14 and me.is_on_floor():
				out["jump"] = true
		elif dist > 1.65:
			var roll := randf()
			if roll < 0.42:
				out["kick"] = true
				_desired_move = 0.0
			elif roll < 0.72:
				_desired_move = dir_to_enemy * 0.85
			else:
				_desired_move = -dir_to_enemy * 0.65
		else:
			var roll := randf()
			if roll < 0.48:
				out["punch"] = true
				_desired_move = 0.0
			elif roll < 0.74:
				out["kick"] = true
				_desired_move = 0.0
			elif roll < 0.88:
				_hold_block = true
				_desired_move = 0.0
			else:
				_desired_move = -dir_to_enemy * 0.85

	out["moveX"] = _desired_move
	out["block"] = _hold_block
	return out

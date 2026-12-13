shader_type canvas_item;

uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap;
uniform float wave_amp : hint_range(0.0, 0.025) = 0.0065;
uniform float wave_freq : hint_range(4.0, 60.0) = 26.0;
uniform float wave_speed : hint_range(0.2, 6.0) = 1.9;
uniform float darken : hint_range(0.1, 0.95) = 0.48;
uniform float electric_glow : hint_range(0.0, 1.0) = 0.0;

void fragment() {
	// Real-time vertically flipped reflection using SCREEN_UV & local UV.y
	float ripple = sin(UV.y * wave_freq + TIME * wave_speed + UV.x * 14.0) * wave_amp;
	ripple += cos(UV.x * 38.0 - TIME * (wave_speed * 1.35)) * (wave_amp * 0.45);
	vec2 refl_uv = vec2(
		clamp(SCREEN_UV.x + ripple * (0.4 + UV.y), 0.002, 0.998),
		clamp(SCREEN_UV.y - UV.y * 0.38 + ripple * 0.5, 0.002, 0.998)
	);
	vec3 refl = texture(screen_tex, refl_uv).rgb;
	float lum = dot(refl, vec3(0.299, 0.587, 0.114));

	// Darken reflection smoothly toward murky black depth
	float depth_fade = mix(1.0, 0.16, clamp(UV.y * 1.25, 0.0, 1.0));
	float water_lum = lum * darken * depth_fade + 0.035;

	// Bright-gray animated surface shimmer line
	float shimmer_band = smoothstep(0.055, 0.0, UV.y);
	float shimmer_wave = 0.65 + 0.35 * sin(UV.x * 65.0 + TIME * 4.5);
	water_lum += shimmer_band * shimmer_wave * 0.52;

	// Crackling electric white arcs for Act 4 electrified floodwater
	if (electric_glow > 0.01) {
		float arc = step(0.92, sin(UV.x * 110.0 + TIME * 28.0) * cos(UV.y * 50.0 - TIME * 19.0));
		water_lum = mix(water_lum, 0.89, (arc * 0.8 + shimmer_band * 0.35) * electric_glow);
	}

	COLOR = vec4(vec3(clamp(water_lum, 0.0, 0.895)), 0.94);
}

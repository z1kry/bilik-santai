shader_type canvas_item;

uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap;
uniform float contrast : hint_range(0.8, 2.0) = 1.25;
uniform float grain_strength : hint_range(0.0, 0.15) = 0.048;
uniform float vignette_strength : hint_range(0.0, 1.2) = 0.68;
uniform float flash_intensity : hint_range(0.0, 1.0) = 0.0;
uniform float subuh_lift : hint_range(0.0, 0.55) = 0.0;
uniform float fade_black : hint_range(0.0, 1.0) = 0.0;

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

void fragment() {
	vec4 src = texture(screen_tex, SCREEN_UV);
	// Strict monochrome luminance conversion
	float lum = dot(src.rgb, vec3(0.299, 0.587, 0.114));

	// High-contrast Limbo curve + lightning flash + subuh pale dawn lift
	lum = (lum - 0.5) * contrast + 0.5;
	lum += flash_intensity * 0.62;
	lum = mix(lum, clamp(lum * 0.92 + 0.34, 0.0, 0.898), subuh_lift);

	// Subtle animated 35mm film grain
	float t = floor(TIME * 24.0);
	float grain = (hash12(FRAGCOORD.xy * 0.75 + vec2(t * 17.3, t * 31.7)) - 0.5) * grain_strength;
	lum += grain;

	// Radial dusk vignette
	vec2 d = SCREEN_UV - vec2(0.5);
	float dist = length(d * vec2(1.22, 1.0));
	float vig = smoothstep(0.32, 0.95, dist) * vignette_strength * (1.0 - subuh_lift * 0.6);
	lum -= vig * 0.52;

	// Strict grayscale cap (#000000 to #E5E5E5 = 0.898)
	lum = clamp(lum, 0.0, 0.898) * (1.0 - fade_black);
	COLOR = vec4(vec3(lum), 1.0);
}

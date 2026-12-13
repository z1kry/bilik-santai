shader_type canvas_item;

uniform sampler2D noise_tex : repeat_enable, filter_linear;
uniform vec2 scroll_speed = vec2(0.025, 0.004);
uniform float density : hint_range(0.0, 1.0) = 0.38;
uniform float brightness : hint_range(0.1, 0.9) = 0.62;

void fragment() {
	vec2 uv1 = UV * vec2(2.2, 1.2) + scroll_speed * TIME;
	vec2 uv2 = UV * vec2(3.6, 1.8) - vec2(scroll_speed.x * 0.65, -scroll_speed.y) * TIME;
	float n1 = texture(noise_tex, uv1).r;
	float n2 = texture(noise_tex, uv2).r;
	float mist = clamp((n1 * 0.62 + n2 * 0.38 - 0.22) * 1.45, 0.0, 1.0);

	// Soft top and bottom vertical fades
	float edge_fade = smoothstep(0.0, 0.28, UV.y) * smoothstep(1.0, 0.72, UV.y);
	float alpha = mist * edge_fade * density;
	COLOR = vec4(vec3(brightness), alpha);
}

/**
 * Smooths edges in a finished picture. Where the brightness of the neighbours differs, the point is mixed along the edge. After
 * the short form of FXAA by T. Lottes (2009), written anew.
 */
export const SOFT_EDGES = /* glsl */ `
precision highp float;
uniform sampler2D uPicture;
uniform vec2 uPoint;
uniform float uSoft;
out vec4 fragment;
float brightness(vec3 colour) { return dot(colour, vec3(0.299, 0.587, 0.114)); }
vec3 at(vec2 p) { return textureLod(uPicture, p, 0.0).rgb; }
void main() {
  vec2 p = gl_FragCoord.xy * uPoint;
  vec3 middle = at(p);
  fragment = vec4(middle, 1.0);
  if (uSoft < 0.5) return;
  float m = brightness(middle);
  float a = brightness(at(p + vec2(-0.5, -0.5) * uPoint));
  float b = brightness(at(p + vec2(0.5, -0.5) * uPoint));
  float c = brightness(at(p + vec2(-0.5, 0.5) * uPoint));
  float d = brightness(at(p + vec2(0.5, 0.5) * uPoint));
  float low = min(m, min(min(a, b), min(c, d)));
  float high = max(m, max(max(a, b), max(c, d)));
  if (high - low < max(0.035, high * 0.09)) return;
  vec2 way = vec2((c + d) - (a + b), (a + c) - (b + d));
  float least = max((a + b + c + d) * 0.03, 0.008);
  way = clamp(way / (min(abs(way.x), abs(way.y)) + least), -8.0, 8.0) * uPoint;
  vec3 near_ = 0.5 * (at(p - way / 6.0) + at(p + way / 6.0));
  vec3 wide_ = near_ * 0.5 + 0.25 * (at(p - way * 0.5) + at(p + way * 0.5));
  float w = brightness(wide_);
  fragment.rgb = w < low || w > high ? near_ : wide_;
}
`;

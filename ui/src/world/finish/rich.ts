// The finish of the level "high": a little shade where surfaces meet, and a soft glow around what is very bright.

import {
  DepthTexture,
  GLSL3,
  LinearFilter,
  NearestFilter,
  OrthographicCamera,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  Vector4,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Scene,
  type WebGLRenderer,
} from "three";
import { sheetOf, SHEET } from "../shapes/sheet.ts";

/** Points that are drawn for each point of the picture. */
const FINE = 4;
/** The glow is worked out in a picture this many times smaller. */
const SMALL = 4;

/** Metres in front of the eye, and the place that a point of the picture shows. */
const PLACE = /* glsl */ `
uniform highp sampler2D uDepth;
/** Nearest and furthest that is drawn, and how wide and tall the picture is one metre away. */
uniform vec4 uLens;
float farAt(vec2 p) {
  float d = textureLod(uDepth, p, 0.0).r;
  return uLens.x * uLens.y / (uLens.y - d * (uLens.y - uLens.x));
}
`;

/**
 * Shade in corners, from the depth of the picture. After M. McGuire and others, "The Alchemy Screen-Space Ambient
 * Obscurance Algorithm" (2011). Most of this shade is worked out in advance, so here only the last metre counts.
 */
const CORNERS = /* glsl */ `
precision highp float;
${PLACE}
uniform vec2 uPoint;
out vec4 fragment;
const int COUNT = 12;
/** Metres. */
const float REACH = 1.1;
/** Metres after which it is gone: far away it would only flicker. */
const float GONE = 160.0;
vec3 placeAt(vec2 p) {
  float far = farAt(p);
  return vec3((p * 2.0 - 1.0) * uLens.zw * far, -far);
}
void main() {
  vec2 p = gl_FragCoord.xy * uPoint;
  vec3 here = placeAt(p);
  fragment = vec4(1.0);
  if (-here.z > GONE) return;
  // The way the surface faces, from the closer neighbour on each side, so edges stay sharp.
  vec2 s = uPoint * 0.5;
  vec3 l = here - placeAt(p - vec2(s.x, 0.0)), r = placeAt(p + vec2(s.x, 0.0)) - here;
  vec3 d = here - placeAt(p - vec2(0.0, s.y)), u = placeAt(p + vec2(0.0, s.y)) - here;
  vec3 n = normalize(cross(abs(l.z) < abs(r.z) ? l : r, abs(d.z) < abs(u.z) ? d : u));
  vec2 disc = min(vec2(REACH) / (-here.z * 2.0 * uLens.zw), vec2(0.12));
  float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float sum = 0.0;
  for (int i = 0; i < COUNT; i++) {
    float share = (float(i) + 0.5) / float(COUNT);
    float a = turn + float(i) * 2.3999632;
    vec3 way = placeAt(p + vec2(cos(a), sin(a)) * disc * share) - here;
    float near_ = dot(way, way);
    float height = dot(way, n) - 0.012 + here.z * 0.0016;
    sum += max(0.0, height) / (near_ + 0.02) * step(near_, REACH * REACH);
  }
  float shade = min(1.0, sum * REACH / float(COUNT));
  fragment = vec4(1.0 - shade * smoothstep(GONE, GONE * 0.4, -here.z));
}
`;

/** What is brighter than sunlit walls: the sky around the sun, and the sun. */
const BRIGHT = /* glsl */ `
precision highp float;
uniform sampler2D uPicture;
uniform vec2 uPoint;
out vec4 fragment;
void main() {
  vec2 p = gl_FragCoord.xy * uPoint;
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 to = (vec2(float(i & 1), float(i >> 1)) - 0.5) * 0.5;
    vec3 c = textureLod(uPicture, p + to * uPoint, 0.0).rgb;
    sum += c * smoothstep(0.8, 1.0, dot(c, vec3(0.299, 0.587, 0.114)));
  }
  fragment = vec4(sum * 0.25, 1.0);
}
`;

/** Spreads a picture along one way. Every reading lies between two points, so it counts for both. */
const SPREAD = /* glsl */ `
precision highp float;
uniform sampler2D uPicture;
uniform vec2 uPoint;
uniform vec2 uWay;
out vec4 fragment;
void main() {
  vec2 p = gl_FragCoord.xy * uPoint;
  vec3 sum = textureLod(uPicture, p, 0.0).rgb * 0.0997;
  float at[4] = float[4](1.4783, 3.4495, 5.4208, 7.3921);
  float weight[4] = float[4](0.1818, 0.1384, 0.0863, 0.0437);
  for (int i = 0; i < 4; i++)
    sum += weight[i] * (textureLod(uPicture, p + uWay * at[i], 0.0).rgb + textureLod(uPicture, p - uWay * at[i], 0.0).rgb);
  fragment = vec4(sum, 1.0);
}
`;

const TOGETHER = /* glsl */ `
precision highp float;
${PLACE}
uniform sampler2D uPicture;
uniform sampler2D uCorners;
uniform sampler2D uGlow;
uniform vec2 uPoint;
out vec4 fragment;
void main() {
  vec2 p = gl_FragCoord.xy * uPoint;
  vec3 colour = textureLod(uPicture, p, 0.0).rgb;
  // The shade is a coarse picture with grain. Its neighbours smooth it, but only those on the same surface.
  float far = farAt(p);
  float sum = 0.0, weights = 1e-4;
  for (int y = 0; y < 4; y++)
    for (int x = 0; x < 4; x++) {
      vec2 q = p + (vec2(float(x), float(y)) - 1.5) * 2.0 * uPoint;
      float w = max(0.0, 1.0 - abs(farAt(q) - far) / (0.12 + far * 0.02));
      sum += w * textureLod(uCorners, q, 0.0).r;
      weights += w;
    }
  float corner = weights > 0.01 ? sum / weights : 1.0;
  // Sunlight reaches into corners.
  float bright = dot(colour, vec3(0.299, 0.587, 0.114));
  colour *= mix(1.0, corner, mix(0.75, 0.4, smoothstep(0.35, 0.8, bright)));
  vec3 glow = textureLod(uGlow, p, 0.0).rgb * 0.22;
  fragment = vec4(colour + glow * (1.0 - colour), 1.0);
}
`;

/** Draws the town with this finish. Needs its programs, so it says when it is ready. */
export function createRich(gl: WebGLRenderer) {
  const picture = (samples = 0) =>
    new WebGLRenderTarget(1, 1, {
      samples,
      depthBuffer: samples > 0,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      generateMipmaps: false,
    });
  const town = picture(FINE);
  const depth = new DepthTexture(1, 1, UnsignedIntType);
  depth.minFilter = depth.magFilter = NearestFilter;
  town.depthTexture = depth;
  const [corners, glow, other] = [picture(), picture(), picture()];

  const uDepth = { value: depth };
  const uLens = { value: new Vector4() };
  const program = (fragmentShader: string, own: Record<string, { value: unknown }> = {}) =>
    new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: { uPoint: { value: new Vector2() }, ...own },
      vertexShader: SHEET,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
  const from = (one: WebGLRenderTarget) => ({ value: one.texture });
  const uWay = { value: new Vector2() };
  const uPicture = from(glow);
  const steps = {
    corners: program(CORNERS, { uDepth, uLens }),
    bright: program(BRIGHT, { uPicture: from(town) }),
    spread: program(SPREAD, { uPicture, uWay }),
    together: program(TOGETHER, {
      uDepth,
      uLens,
      uPicture: from(town),
      uCorners: from(corners),
      uGlow: from(glow),
    }),
  };
  const view = new OrthographicCamera();
  const sheet = sheetOf(steps.together);
  const run = (material: ShaderMaterial, to: WebGLRenderTarget | null, x: number, y: number) => {
    sheet.material = material;
    (material.uniforms.uPoint!.value as Vector2).set(1 / x, 1 / y);
    gl.setRenderTarget(to);
    gl.render(sheet, view);
  };

  const rich = {
    ready: false,
    /** Translates its programs beside the page. */
    async prepare() {
      const begun = Object.values(steps).map((material) => {
        sheet.material = material;
        return gl.compileAsync(sheet, view);
      });
      await Promise.all(begun);
      rich.ready = true;
    },
    draw(scene: Scene, camera: PerspectiveCamera, { x, y }: Vector2) {
      const half = [Math.ceil(x / 2), Math.ceil(y / 2)] as const;
      const small = [Math.ceil(x / SMALL), Math.ceil(y / SMALL)] as const;
      town.setSize(x, y);
      corners.setSize(...half);
      glow.setSize(...small);
      other.setSize(...small);
      const tall = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
      uLens.value.set(camera.near, camera.far, tall * camera.aspect, tall);

      gl.setRenderTarget(town);
      gl.render(scene, camera);
      run(steps.corners, corners, ...half);
      run(steps.bright, glow, ...small);
      // Twice, the second time wider, so the glow has a small bright middle and a wide soft edge.
      for (const wide of [1, 2.5]) {
        uPicture.value = glow.texture;
        uWay.value.set(wide / small[0], 0);
        run(steps.spread, other, ...small);
        uPicture.value = other.texture;
        uWay.value.set(0, wide / small[1]);
        run(steps.spread, glow, ...small);
      }
      run(steps.together, null, x, y);
    },
    dispose() {
      for (const one of [town, corners, glow, other, depth, sheet.geometry]) one.dispose();
      for (const one of Object.values(steps)) one.dispose();
    },
  };
  return rich;
}

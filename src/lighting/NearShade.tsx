import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AlwaysDepth,
  Color,
  DepthTexture,
  GLSL3,
  LessEqualCompare,
  LinearFilter,
  Matrix4,
  NearestFilter,
  OrthographicCamera,
  ShaderMaterial,
  UnsignedIntType,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Camera,
  type SkinnedMesh,
  type WebGLRenderer,
} from "three";
import type { Ground } from "../core/ground.ts";
import { useSettings, type Level } from "../store/settings.ts";
import { light } from "../world/materials/light.ts";
import { shade } from "../world/materials/shade.ts";
import { sheetOf, SHEET } from "../world/shapes/sheet.ts";
import { THROWS } from "./layers.ts";

/** Points along one side of the picture. */
const SIDES: Record<Level, number> = { base: 2048, high: 4096 };
/** Metres from the middle to the edge of the picture. Higher up a wider one is used, and very high none. */
const REACH = [45, 90, 180] as const;
/** Up to this height above the ground, as a share of the reach. */
const LOW = 0.5;
/** Share of the reach after which the picture is drawn again: on foot, and for somebody who flies and is much faster. */
const MOVED = { foot: 0.22, air: 0.35, high: 6 };

const state = { stale: true };
type Prepare = (x: number, z: number, reach: number) => void;
const prepares = new Set<Prepare>();
/** Calls `prepare` before the shade around a place is drawn, for things that are only there while they are needed. */
export function beforeShade(prepare: Prepare): () => void {
  prepares.add(prepare);
  return () => prepares.delete(prepare);
}
/** Something that throws a shade was added or taken away. */
export const shadeChanged = () => (state.stale = true);

/** Somebody who moves, and the material that shows only their form. `x`, `y` and `z` are the middle of their body. */
interface Person {
  skin: SkinnedMesh;
  shade: ShaderMaterial;
  x: number;
  y: number;
  z: number;
}
/** The one who is seen now. They change the shade in every picture, while the town stands still. */
export const person: { now: Person | undefined } = { now: undefined };
/** Metres from the middle of a person to their furthest hand or foot. */
const BODY = 1.5;

/** A second picture of the town without the person, and a way to put parts of it back. */
function createCopy(side: number) {
  const still = new WebGLRenderTarget(side, side, { depthBuffer: true });
  still.depthTexture = new DepthTexture(side, side, UnsignedIntType);
  still.depthTexture.minFilter = still.depthTexture.magFilter = NearestFilter;
  const material = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { uFrom: { value: still.depthTexture } },
    vertexShader: SHEET,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform highp sampler2D uFrom;
      out vec4 c;
      void main() {
        c = vec4(1.0);
        gl_FragDepth = texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0).r;
      }`,
    depthFunc: AlwaysDepth,
  });
  const sheet = sheetOf(material);
  return {
    still,
    sheet,
    dispose() {
      for (const one of [still.depthTexture!, still, sheet.geometry, material]) one.dispose();
    },
  };
}

/**
 * A picture of everything near the visitor, seen from the sun. The town stands still, so it is drawn only when the visitor
 * has moved on, or when the hour changes. Only the few points around somebody who moves are drawn again each time.
 */
export function NearShade({ ground }: { ground: Ground }) {
  const scene = useThree((three) => three.scene);
  const side = useSettings(({ level }) => SIDES[level]);
  const { target, camera } = useMemo(() => {
    const target = new WebGLRenderTarget(side, side, { depthBuffer: true });
    const depth = new DepthTexture(side, side, UnsignedIntType);
    depth.compareFunction = LessEqualCompare;
    depth.minFilter = depth.magFilter = LinearFilter;
    target.depthTexture = depth;
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 900);
    camera.layers.set(THROWS);
    return { target, camera };
  }, [side]);
  const copy = useRef<ReturnType<typeof createCopy>>(undefined);
  /** The part of the picture in which the person was drawn: corner and size. */
  const drawn = useRef<Vector4>(undefined);
  useEffect(
    () => () => {
      light.uNearStep.value = 0;
      light.uNearMap.value = null;
      target.dispose();
      copy.current?.dispose();
      copy.current = undefined;
      drawn.current = undefined;
      state.stale = true;
    },
    [target],
  );
  const last = useMemo(() => ({ x: NaN, z: NaN, reach: 0, sun: new Vector3() }), []);

  /** Draws the town as the sun sees it, if it has to be drawn again. Says whether there is such a picture. */
  function drawTown(
    gl: WebGLRenderer,
    eye: Camera,
    to: WebGLRenderTarget,
  ): "none" | "same" | "new" {
    const sun = light.uSun.value;
    const { x, y, z } = eye.position;
    const high = y - ground.at(x, z);
    const reach = REACH.find((one) => high < one * LOW);
    if (!reach || sun.y <= 0.02) {
      light.uNearStep.value = 0;
      last.reach = 0;
      return "none";
    }
    // Most of it lies in front of the visitor.
    const ahead = eye.getWorldDirection(new Vector3());
    const flat = Math.hypot(ahead.x, ahead.z) || 1;
    const [mx, mz] = [x + (ahead.x / flat) * reach * 0.6, z + (ahead.z / flat) * reach * 0.6];
    const moved = Math.hypot(mx - last.x, mz - last.z);
    const same = reach === last.reach && !state.stale && last.sun.equals(sun);
    if (same && moved < reach * (high < MOVED.high ? MOVED.foot : MOVED.air)) return "same";
    Object.assign(last, { x: mx, z: mz, reach });
    last.sun.copy(sun);
    state.stale = false;

    const middle = new Vector3(mx, ground.at(mx, mz), mz);
    camera.left = camera.bottom = -reach;
    camera.right = camera.top = reach;
    camera.position.copy(middle).addScaledVector(sun, 450);
    camera.up.set(0, 1, 0);
    camera.lookAt(middle);
    camera.updateMatrixWorld();
    camera.updateProjectionMatrix();

    for (const prepare of prepares) prepare(mx, mz, reach);
    const { overrideMaterial, background } = scene;
    scene.overrideMaterial = shade();
    scene.background = null;
    gl.setRenderTarget(to);
    gl.clear(true, true, false);
    gl.render(scene, camera);
    Object.assign(scene, { overrideMaterial, background });

    light.uNear.value
      .copy(new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1))
      .multiply(camera.projectionMatrix)
      .multiply(camera.matrixWorldInverse);
    light.uNearMap.value = target.depthTexture;
    light.uNearStep.value = (2 * reach) / side;
    return "new";
  }

  /** Puts the town back where the person was, and draws them where they are now. */
  function drawPerson(gl: WebGLRenderer, { sheet }: ReturnType<typeof createCopy>, all: boolean) {
    const now = person.now;
    const [old, half] = [drawn.current, BODY / light.uNearStep.value];
    drawn.current = undefined;
    if (now) {
      const at = new Vector3(now.x, now.y, now.z).applyMatrix4(light.uNear.value);
      const [u, v] = [at.x * side, at.y * side];
      if (Math.min(u, v, side - u, side - v) > half)
        drawn.current = new Vector4(u - half, v - half, half * 2, half * 2).ceil();
    }
    const { autoClear } = gl;
    gl.autoClear = false;
    target.scissorTest = !all;
    if (all || old) {
      if (old) target.scissor.copy(old);
      gl.setRenderTarget(target);
      gl.render(sheet, camera);
    }
    if (now && drawn.current) {
      target.scissorTest = true;
      target.scissor.copy(drawn.current);
      gl.setRenderTarget(target);
      const { material: own } = now.skin;
      now.skin.material = now.shade;
      const { mask } = now.skin.layers;
      now.skin.layers.enable(THROWS);
      gl.render(now.skin, camera);
      now.skin.layers.mask = mask;
      now.skin.material = own;
    }
    gl.autoClear = autoClear;
  }

  // After the visitor has moved, before the picture is drawn.
  useFrame(({ gl, camera: eye }) => {
    // The second picture is only there once somebody walks.
    if (person.now && !copy.current) {
      copy.current = createCopy(side);
      state.stale = true;
    }
    const before = gl.getRenderTarget();
    const clear = gl.getClearColor(new Color());
    const alpha = gl.getClearAlpha();
    const town = drawTown(gl, eye, copy.current?.still ?? target);
    if (copy.current && town !== "none" && (person.now || drawn.current || town === "new"))
      drawPerson(gl, copy.current, town === "new");
    gl.setRenderTarget(before);
    gl.setClearColor(clear, alpha);
  }, -1);
  return null;
}

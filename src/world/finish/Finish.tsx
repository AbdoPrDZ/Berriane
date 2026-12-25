import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef } from "react";
import {
  GLSL3,
  LinearFilter,
  OrthographicCamera,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type PerspectiveCamera,
  type Texture,
} from "three";
import { useSettings } from "../../store/settings.ts";
import { pace } from "../Pace.tsx";
import { sheetOf, SHEET } from "../shapes/sheet.ts";
import { SOFT_EDGES } from "./edges.ts";
import { samples } from "./programs.ts";
import { createRich } from "./rich.ts";

/** Points that are drawn for each point of the picture, to smooth its edges, once everything stands still. */
const FINE = 4;

/**
 * Draws the town into a picture of its own, and that one onto the screen. Smoothing edges with several points for each
 * point costs a simple graphics chip a third of its time. So while something moves, edges are smoothed in the
 * finished picture instead. The level "high" has a finish of its own.
 */
export function Finish() {
  const { gl, scene, camera, invalidate } = useThree();
  const level = useSettings((settings) => settings.level);
  const { quick, fine, sheet, view, material } = useMemo(() => {
    const target = (samples: number) =>
      new WebGLRenderTarget(1, 1, {
        samples,
        minFilter: LinearFilter,
        magFilter: LinearFilter,
        generateMipmaps: false,
      });
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: {
        uPicture: { value: null as Texture | null },
        uPoint: { value: new Vector2() },
        uSoft: { value: 0 },
      },
      vertexShader: SHEET,
      fragmentShader: SOFT_EDGES,
      depthTest: false,
      depthWrite: false,
    });
    return {
      quick: target(0),
      fine: target(FINE),
      sheet: sheetOf(material),
      view: new OrthographicCamera(),
      material,
    };
  }, []);
  useEffect(
    () => () => {
      quick.dispose();
      fine.dispose();
      sheet.geometry.dispose();
      material.dispose();
    },
    [quick, fine, sheet, material],
  );

  const rich = useRef<ReturnType<typeof createRich>>(undefined);
  useEffect(() => {
    if (level !== "high") return;
    const own = (rich.current = createRich(gl));
    // Until then the picture is drawn as on the level "base". It stays like that if the card cannot do more.
    own.prepare().then(
      () => invalidate(),
      (error: unknown) => console.warn(error),
    );
    return () => {
      own.dispose();
      rich.current = undefined;
    };
  }, [level, gl, invalidate]);

  const draw = useCallback(() => {
    const size = gl.getDrawingBufferSize(new Vector2());
    if (rich.current?.ready) {
      rich.current.draw(scene, camera as PerspectiveCamera, size);
      return;
    }
    const isQuick = pace.moves && level === "base";
    const target = isQuick ? quick : fine;
    target.setSize(size.x, size.y);
    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    material.uniforms.uPicture!.value = target.texture;
    (material.uniforms.uPoint!.value as Vector2).set(1 / size.x, 1 / size.y);
    material.uniforms.uSoft!.value = isQuick ? 1 : 0;
    gl.render(sheet, view);
  }, [gl, scene, camera, level, quick, fine, sheet, view, material]);
  useEffect(() => {
    pace.draw = draw;
  }, [draw]);

  // A number above 0 means that this draws the picture, not the library.
  const started = useRef(false);
  useFrame(() => {
    if (!pace.ready) {
      if (started.current) return;
      started.current = true;
      // All programs are handed over at once, so the graphics card translates them side by side while the page goes on.
      gl.setRenderTarget(quick);
      const begun = [
        gl.compileAsync(scene, camera),
        gl.compileAsync(samples(), camera, scene),
        gl.compileAsync(sheet, view),
      ];
      gl.setRenderTarget(null);
      const go = () => {
        pace.ready = true;
        invalidate();
      };
      Promise.all(begun).then(go, go);
      return;
    }
    draw();
  }, 1);
  return null;
}

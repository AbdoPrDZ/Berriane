import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import {
  ClampToEdgeWrapping,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  Frustum,
  GLSL3,
  Box3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  BufferAttribute,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  RedFormat,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
  UnsignedByteType,
  Vector4,
  Vector3,
  type Texture,
} from "three";
import { FRAMES } from "../../core/cover.ts";
import type { Ground } from "../../core/ground.ts";
import { Patches, SQUARES } from "../../core/patches.ts";
import { toPlace } from "../../core/place.ts";
import { inBackground } from "../../data/background.ts";
import { fileAddress } from "../../data/load.ts";
import type { StreetFile } from "../../data/schemas.ts";
import type { CoverInput } from "../../core/cover.ts";
import { grain } from "../materials/grain.ts";
import { light } from "../materials/light.ts";
import { noise } from "../materials/noise.ts";
import { LAND_FRAGMENT, LAND_VERTEX } from "./land-program.ts";
import { ORDER } from "../order.ts";

const MOST = 400;

const plain = (data: Uint8Array, wide: number, tall: number, channels: 1 | 4, smooth: boolean) => {
  const texture = new DataTexture(data, wide, tall, channels === 1 ? RedFormat : undefined);
  texture.type = UnsignedByteType;
  texture.wrapS = texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = smooth ? LinearFilter : NearestFilter;
  texture.minFilter = smooth ? LinearMipmapLinearFilter : NearestFilter;
  texture.generateMipmaps = smooth;
  texture.unpackAlignment = channels === 1 ? 1 : 4;
  if (smooth) texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
};

function makeUniforms(ground: Ground) {
  const heights = ground.grids.map(({ heights, nx, nz }) => {
    const texture = new DataTexture(heights, nx, nz, RedFormat, FloatType);
    texture.minFilter = texture.magFilter = NearestFilter;
    texture.needsUpdate = true;
    return texture;
  });
  const from = toPlace(32.86, 3.73);
  const to = toPlace(32.795, 3.805);
  const frame = ({
    x0,
    z0,
    step,
    nx,
    nz,
  }: {
    x0: number;
    z0: number;
    step: number;
    nx: number;
    nz: number;
  }) => new Vector4(x0, z0, nx * step, nz * step);
  return {
    ...light,
    ...grain,
    ...noise,
    uHeights: { value: heights },
    uGrids: { value: ground.grids.map(({ x0, z0, step }) => new Vector4(x0, z0, step, 0)) },
    uCover: {
      value: [
        plain(new Uint8Array(4), 1, 1, 4, false),
        plain(new Uint8Array(4), 1, 1, 4, false),
      ] as Texture[],
    },
    uCoverFrames: { value: [frame(FRAMES.ksar), frame(FRAMES.town)] },
    uKinds: { value: plain(new Uint8Array(4), 1, 1, 1, false) as Texture },
    uLand: { value: plain(new Uint8Array([190, 160, 120, 255]), 1, 1, 4, false) as Texture },
    uLandFrame: { value: new Vector4(from.x, from.z, to.x - from.x, to.z - from.z) },
    uEye: { value: new Vector3() },
  };
}

/** The ground of the whole valley, in one drawing. */
export function Land({ ground, streets }: { ground: Ground; streets: StreetFile }) {
  const redraw = useThree(({ invalidate }) => invalidate);
  const { mesh, chosen, patches } = useMemo(() => {
    const shape = new InstancedBufferGeometry();
    const side = SQUARES + 1;
    const corners = new Float32Array(side * side * 3);
    for (let j = 0; j < side; j++)
      for (let i = 0; i < side; i++) corners.set([i / SQUARES, 0, j / SQUARES], (j * side + i) * 3);
    const order: number[] = [];
    for (let j = 0; j < SQUARES; j++)
      for (let i = 0; i < SQUARES; i++) {
        const at = j * side + i;
        order.push(at, at + side, at + 1, at + 1, at + side, at + side + 1);
      }
    shape.setAttribute("position", new BufferAttribute(corners, 3));
    shape.setIndex(order);
    const chosen = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    chosen.setUsage(DynamicDrawUsage);
    shape.setAttribute("aPiece", chosen);
    const material = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: makeUniforms(ground),
      vertexShader: LAND_VERTEX,
      fragmentShader: LAND_FRAGMENT,
    });
    const mesh = new Mesh(shape, material);
    // Every piece is looked at on its own.
    mesh.frustumCulled = false;
    // After the houses, so the ground they hide costs nothing.
    mesh.renderOrder = ORDER.ground;
    mesh.name = "land";
    return { mesh, chosen, patches: new Patches((x, z) => ground.at(x, z)) };
  }, [ground]);

  useEffect(() => {
    const { uniforms } = mesh.material;
    const input: CoverInput = {
      streets: streets.streets,
      wadis: streets.wadis,
      open: streets.open,
      ring: streets.ring,
      green: ground.green,
    };
    let gone = false;
    const { ksar, town } = FRAMES;
    void Promise.all([
      inBackground("cover", { zone: "ksar", input }),
      inBackground("cover", { zone: "town", input }),
      inBackground("kinds", input),
      new TextureLoader().loadAsync(fileAddress("textures/land.webp")),
    ]).then(([near, far, kinds, land]) => {
      if (gone) return;
      uniforms.uCover!.value = [
        plain(near, ksar.nx, ksar.nz, 4, true),
        plain(far, town.nx, town.nz, 4, true),
      ];
      uniforms.uKinds!.value = plain(kinds, ksar.nx, ksar.nz, 1, false);
      land.colorSpace = SRGBColorSpace;
      land.flipY = false;
      uniforms.uLand!.value = land;
      redraw();
    });
    return () => {
      gone = true;
      for (const one of uniforms.uCover!.value as Texture[]) one.dispose();
      (uniforms.uKinds!.value as Texture).dispose();
      (uniforms.uLand!.value as Texture).dispose();
    };
  }, [mesh, ground, streets, redraw]);

  useEffect(
    () => () => {
      mesh.geometry.dispose();
      for (const one of mesh.material.uniforms.uHeights!.value as Texture[]) one.dispose();
      mesh.material.dispose();
    },
    [mesh],
  );

  const view = useMemo(
    () => ({ frustum: new Frustum(), matrix: new Matrix4(), box: new Box3() }),
    [],
  );
  useFrame(({ camera }) => {
    camera.updateMatrixWorld();
    view.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    view.frustum.setFromProjectionMatrix(view.matrix);
    const count = patches.choose(
      camera.position,
      ({ x, z, size, low, high }) => {
        view.box.min.set(x, low, z);
        view.box.max.set(x + size, high, z + size);
        return view.frustum.intersectsBox(view.box);
      },
      chosen.array as Float32Array,
    );
    mesh.geometry.instanceCount = count;
    chosen.clearUpdateRanges();
    chosen.addUpdateRange(0, count * 4);
    chosen.needsUpdate = true;
    (mesh.material.uniforms.uEye!.value as Vector3).copy(camera.position);
  });

  return <primitive object={mesh} />;
}

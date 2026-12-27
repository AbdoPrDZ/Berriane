import { useEffect, useRef, useState } from "react";
import {
  ArrowHelper,
  Box3,
  BufferGeometry,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  HemisphereLight,
  LineBasicMaterial,
  LineLoop,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Point } from "../../core/shapes.ts";
import { useAllTexts } from "../../store/texts.ts";
import { classes } from "../kit/basics.tsx";

/** Metres. */
const PERSON = { tall: 1.75, thick: 0.24 };

/** Shows a model that passed `checkModel`, on the outline it was made for. `rings` are metres from its origin. */
export default function ModelView({ file, rings }: { file: Blob; rings: readonly Point[][] }) {
  const words = useAllTexts().contribute;
  const place = useRef<HTMLDivElement>(null);
  const [broken, setBroken] = useState<Blob>();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let gone = false;
    let close = () => {};
    file
      .arrayBuffer()
      .then((bytes) => new GLTFLoader().parseAsync(bytes, ""))
      .then(({ scene }) => {
        if (gone) return;
        close = show(place.current!, scene, rings);
        setReady(true);
      })
      .catch((error: unknown) => {
        console.warn(error);
        if (!gone) setBroken(file);
      });
    return () => {
      gone = true;
      close();
    };
  }, [file, rings]);
  if (broken === file) return <p role="alert">{words.cannotShow}</p>;
  return (
    <figure className="model-view my-3" aria-busy={!ready}>
      <div
        ref={place}
        className={classes(
          "h-[min(26rem,58dvh)] overflow-hidden rounded-field bg-[#dfe7ea] [&_canvas]:block [&_canvas]:cursor-grab",
          !ready && "animate-pulse",
        )}
      />
      <figcaption className="mt-2 text-sm text-soft">{words.view}</figcaption>
    </figure>
  );
}

function show(place: HTMLElement, model: Object3D, rings: readonly Point[][]): () => void {
  const renderer = new WebGLRenderer({ antialias: true });
  const scene = new Scene();
  scene.background = new Color("#dfe7ea");
  scene.add(model);
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  // The whole outline is in the picture too, also when the model is much smaller.
  const all = box.clone();
  for (const [x, z] of rings.flat()) all.expandByPoint(new Vector3(x, 0, z));
  const { x: wide, y: high, z: deep } = all.getSize(new Vector3());
  const reach = Math.max(wide, high, deep, 6);

  scene.add(new HemisphereLight("#ffffff", "#b39a78", 1.6));
  const sun = new DirectionalLight("#fff2dc", 2.4);
  sun.position.set(-reach, reach * 1.6, reach);
  scene.add(sun);
  scene.add(
    new Mesh(
      new CircleGeometry(reach * 2.2, 48).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({ color: "#d9c3a0", roughness: 1 }),
    ),
  );
  for (const ring of rings) {
    const line = new LineLoop(
      new BufferGeometry().setFromPoints(ring.map(([x, z]) => new Vector3(x, 0.06, z))),
      new LineBasicMaterial({ color: "#1f5f8b", depthTest: false }),
    );
    line.renderOrder = 1;
    scene.add(line);
  }
  // Somebody beside the building, so its size can be judged.
  const person = new Mesh(
    new CapsuleGeometry(PERSON.thick, PERSON.tall - 2 * PERSON.thick, 4, 12),
    new MeshStandardMaterial({ color: "#3a4a63" }),
  );
  person.position.set(box.min.x + size.x * 0.3, PERSON.tall / 2, box.max.z + 1.6);
  scene.add(person);
  scene.add(
    new ArrowHelper(
      new Vector3(0, 0, -1),
      new Vector3(box.max.x + 1.5, 0.1, (box.min.z + box.max.z) / 2),
      Math.max(3, reach * 0.35),
      "#b3261e",
      1.2,
      0.8,
    ),
  );

  const camera = new PerspectiveCamera(40, 1, reach / 200, reach * 20);
  const middle = all.getCenter(new Vector3());
  camera.position.set(middle.x + reach * 0.9, middle.y + reach * 0.9, middle.z + reach * 1.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(middle);
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.minDistance = reach / 10;
  controls.maxDistance = reach * 6;
  const draw = () => renderer.render(scene, camera);
  controls.addEventListener("change", draw);
  const watch = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = place;
    if (!clientWidth) return;
    camera.aspect = clientWidth / clientHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(clientWidth, clientHeight);
    draw();
  });
  renderer.domElement.setAttribute("aria-hidden", "true");
  place.append(renderer.domElement);
  controls.update();
  watch.observe(place);
  return () => {
    watch.disconnect();
    controls.dispose();
    scene.traverse((one) => {
      const { geometry, material } = one as Partial<Mesh>;
      geometry?.dispose();
      for (const each of [material ?? []].flat()) each.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}

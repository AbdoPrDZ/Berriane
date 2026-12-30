import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { Group, Mesh, Vector3 } from "three";
import { inBackground } from "../../data/background.ts";
import { givenModels, tellPreview, useGiven, type NearGiven } from "../../data/given.ts";
import { FILES } from "../../data/load.ts";
import type { FormOf } from "../../data/published.ts";
import { THROWS } from "../../lighting/layers.ts";
import { shadeChanged } from "../../lighting/NearShade.tsx";
import { detail } from "../detail.ts";
import { solid } from "../materials/solid.ts";
import { nearFirst } from "../order.ts";
import { geometryOf } from "../shapes/geometry.ts";
import { joined } from "../shapes/joined.ts";
import { choose, type Chosen } from "./choose.ts";
import type { DrawnModel, Placed } from "./places.ts";
import { fences, replace } from "./replaced.ts";

/** Metres the camera may move before it is chosen again what is drawn. */
const MOVED = 4;
/** Files that are loaded at the same time. */
const AT_ONCE = 3;
/** Metres up to which a building gets its mark, and how many get one. */
const MARKED = { far: 60, count: 3 };

/** The buildings whose models people gave. All of them are one drawing. */
export function GivenBuildings() {
  const redraw = useThree(({ invalidate }) => invalidate);
  const given = useMemo(() => new Buildings(redraw), [redraw]);
  useEffect(() => {
    given.start();
    return () => given.dispose();
  }, [given]);
  useFrame(({ camera }) => given.approach(camera.position));
  return <primitive object={given.group} />;
}

const keyOf = ({ model }: Placed, form: FormOf) => `${model.id} ${form}`;

class Buildings {
  readonly group = new Group();
  private placed: Placed[] = [];
  /** Those that came with the page. They are part of the houses, and only get a mark. */
  private own: Pick<NearGiven, "id" | "top">[] = [];
  private ksar = 0;
  /** Every house that has a model, so two models beside each other leave out the same wall. */
  private all: ReadonlySet<number> = new Set();
  private readonly loaded = new Map<string, DrawnModel>();
  private readonly loading = new Set<string>();
  private readonly failed = new Set<string>();
  private chosen: Chosen[] = [];
  private forms = new Map<string, FormOf>();
  private shown = "";
  private mesh: Mesh | undefined;
  private readonly place = new Vector3(NaN);
  private left = false;
  private readonly redraw: () => void;

  constructor(redraw: () => void) {
    this.redraw = redraw;
  }

  start() {
    this.left = false;
    givenModels
      .then((models) => inBackground("places", { files: FILES, models }))
      .then(({ placed, left, own, ksar }) => {
        if (this.left) return;
        Object.assign(this, { placed, own, ksar });
        this.all = new Set(placed.flatMap(({ houses }) => houses));
        const { preview } = useGiven.getState();
        const lost = preview && left.find(({ id }) => id === preview.id);
        if (lost) tellPreview({ problem: lost.why });
        this.place.x = NaN;
        this.redraw();
      })
      // The ordinary houses stay.
      .catch((error: unknown) => console.warn(error));
  }

  approach(eye: Vector3) {
    if (this.place.distanceTo(eye) < MOVED) return;
    this.place.copy(eye);
    this.look();
  }

  private look() {
    const { x, y, z } = this.place;
    this.chosen = choose(this.placed, [x, y, z], this.forms, detail.reach);
    this.forms = new Map(this.chosen.map(({ one, form }) => [one.model.id, form]));
    this.mark();
    this.forget();
    this.load();
    this.draw();
  }

  private mark() {
    const { x, y, z } = this.place;
    const near = [
      ...this.own.map((one) => ({ ...one, credit: "" })),
      ...this.chosen
        .filter(({ one }) => this.formOf(one) !== undefined)
        .map(({ one: { model, top } }) => ({ id: model.id, top, credit: model.credit })),
    ]
      .map((one) => ({
        one,
        away: Math.hypot(one.top[0] - x, Math.max(0, y - one.top[1]), one.top[2] - z),
      }))
      .filter(({ away }) => away < MARKED.far)
      .sort((a, b) => a.away - b.away)
      .slice(0, MARKED.count)
      .map(({ one }) => one);
    const said = (all: NearGiven[]) => all.map(({ id }) => id).join();
    if (said(near) !== said(useGiven.getState().near)) useGiven.setState({ near });
  }

  /** Throws away what is far behind. */
  private forget() {
    const wanted = new Set(this.chosen.map(({ one }) => one.model.id));
    for (const key of this.loaded.keys())
      if (!wanted.has(key.slice(0, key.indexOf(" ")))) this.loaded.delete(key);
  }

  private load() {
    for (const { one, form } of this.chosen) {
      if (this.loading.size >= AT_ONCE) return;
      const key = keyOf(one, form);
      if (this.loaded.has(key) || this.loading.has(key) || this.failed.has(key)) continue;
      this.loading.add(key);
      inBackground("given", { files: FILES, one, form, gone: this.all })
        .then(
          (drawn) => {
            this.loaded.set(key, drawn);
          },
          (error: unknown) => {
            console.warn(error);
            // Until the page is opened again its ordinary house stands there.
            this.failed.add(key);
            const { preview } = useGiven.getState();
            if (one.model.id === preview?.id && !preview.ready) tellPreview({ problem: "offline" });
          },
        )
        .finally(() => {
          this.loading.delete(key);
          if (this.left) return;
          this.look();
          this.redraw();
        });
    }
  }

  /** The wanted form, or another one until it is there. */
  private formOf(one: Placed): DrawnModel | undefined {
    const wanted = this.forms.get(one.model.id);
    if (!wanted) return undefined;
    for (const form of new Set<FormOf>([wanted, "middle", "far", "fine"])) {
      const drawn = this.loaded.get(keyOf(one, form));
      if (drawn) return drawn;
    }
    return undefined;
  }

  private draw() {
    const drawn = this.chosen.flatMap(({ one, away }) => {
      const form = this.formOf(one);
      return form ? [{ one, form, away }] : [];
    });
    if (this.mesh) this.mesh.renderOrder = nearFirst(drawn[0]?.away ?? 0);
    const shown = drawn
      .map(({ one, form }) => `${one.model.id} ${form.shape.index.length}`)
      .sort()
      .join();
    if (shown === this.shown) return;
    this.shown = shown;
    this.clear();
    if (drawn.length > 0) {
      const mesh = new Mesh(geometryOf(joined(drawn.map(({ form }) => form.shape))), solid());
      mesh.matrixAutoUpdate = false;
      mesh.layers.enable(THROWS);
      mesh.name = "given";
      mesh.renderOrder = nearFirst(drawn[0]!.away);
      this.mesh = mesh;
      this.group.add(mesh);
    }
    // In the same moment as the model comes, so there is never a gap, and never two buildings in one place.
    const [ksar, outside] = [new Set<number>(), new Set<number>()];
    const tops = new Map<number, number>();
    for (const { one, form } of drawn)
      one.houses.forEach((house, i) => {
        if (house < this.ksar) ksar.add(house);
        else outside.add(house - this.ksar);
        tops.set(house, form.tops[i]!);
      });
    replace({ ksar, outside });
    fences.change(tops);
    const { preview } = useGiven.getState();
    if (preview && !preview.ready && drawn.some(({ one }) => one.model.id === preview.id))
      tellPreview({ ready: true });
    document.documentElement.dataset.given = String(drawn.length);
    this.mark();
    shadeChanged();
    this.redraw();
  }

  private clear() {
    if (!this.mesh) return;
    this.group.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh = undefined;
  }

  dispose() {
    this.left = true;
    this.shown = "";
    this.clear();
    replace({ ksar: new Set(), outside: new Set() });
    fences.change(new Map());
  }
}

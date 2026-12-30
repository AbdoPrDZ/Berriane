import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { boxOf, type Point } from "../../core/shapes.ts";
import { spotAt, type Spot } from "../../data/spot.ts";
import { useAllTexts, useTexts } from "../../store/texts.ts";
import { COLOURS, planOf, REACH, SCALE } from "../../ui/plan.ts";
import type { TownFiles } from "./known.ts";

/** Metres over the width of the map: from one house to the whole town. */
const SPANS = { least: 60, most: 3200, start: 700, chosen: 260 };
/** Points around a landmark that still mean it, because a finger is not a needle. */
const FINGER = 14;
/** What could be added. */
const NEXT = "#a9cbe0";

interface Middle {
  x: number;
  z: number;
  span: number;
}
const kept = ({ x, z, span }: Middle): Middle => ({
  x: Math.min(REACH.x1, Math.max(REACH.x0, x)),
  z: Math.min(REACH.z1, Math.max(REACH.z0, z)),
  span: Math.min(SPANS.most, Math.max(SPANS.least, span)),
});

/** The town from above, with every house. Pointing at one chooses it. */
export function PickMap({
  town,
  spots,
  next,
  onPick,
}: {
  town: TownFiles;
  /** What is chosen. */
  spots: readonly Spot[];
  /** What could be added to it. */
  next: readonly Spot[];
  onPick: (spot: Spot) => void;
}) {
  const {
    contribute: words,
    ui: { north },
  } = useAllTexts();
  const language = useTexts((texts) => texts.language!);
  const names = useMemo(() => namesOf(town, language, words.oldTown), [town, language, words]);
  const page = useRef<HTMLCanvasElement>(null);
  const [middle, setMiddle] = useState<Middle>({ x: 0, z: -40, span: SPANS.start });
  const [size, setSize] = useState({ wide: 0, high: 0 });
  const [marked, setMarked] = useState(false);
  const fingers = useRef(new Map<number, Point>());
  const moved = useRef(false);

  // What was chosen in the list comes into view.
  const [shown, setShown] = useState<Spot>();
  const spot = spots.at(-1);
  if (spot && spot !== shown) {
    setShown(spot);
    const [x, z] = spot.at;
    const tall = size.wide ? size.high / size.wide : 1;
    const isSeen =
      Math.abs(x - middle.x) < middle.span * 0.45 &&
      Math.abs(z - middle.z) < middle.span * 0.45 * tall;
    if (!isSeen || middle.span > SPANS.start)
      setMiddle(kept({ x, z, span: Math.min(middle.span, SPANS.chosen) }));
  }

  useEffect(() => {
    const canvas = page.current!;
    const watch = new ResizeObserver(() =>
      setSize({ wide: canvas.clientWidth, high: canvas.clientHeight }),
    );
    watch.observe(canvas);
    // React listens to the wheel in a way that cannot keep the page from moving.
    const turn = (event: WheelEvent) => {
      event.preventDefault();
      const { left, top, width, height } = canvas.getBoundingClientRect();
      const [u, v] = [event.clientX - left - width / 2, event.clientY - top - height / 2];
      setMiddle((old) => {
        const next = kept({ ...old, span: old.span * Math.exp(event.deltaY * 0.0015) });
        // The place under the mouse stays under it.
        const change = (old.span - next.span) / width;
        return kept({ ...next, x: old.x + u * change, z: old.z + v * change });
      });
    };
    canvas.addEventListener("wheel", turn, { passive: false });
    return () => {
      watch.disconnect();
      canvas.removeEventListener("wheel", turn);
    };
  }, []);
  useEffect(() => {
    if (size.wide) draw(page.current!, town, middle, spots, next, marked, names);
  }, [town, middle, spots, next, size, marked, names]);

  const grow = (by: number) => setMiddle((old) => kept({ ...old, span: old.span * by }));
  const pickAt = (p: Point) => onPick(spotAt(p, town, (FINGER * middle.span) / size.wide));

  const down = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    if (fingers.current.size === 0) moved.current = false;
    fingers.current.set(event.pointerId, [event.clientX, event.clientY]);
  };
  const move = (event: PointerEvent) => {
    const old = fingers.current.get(event.pointerId);
    if (!old) return;
    const now: Point = [event.clientX, event.clientY];
    if (!moved.current && Math.hypot(now[0] - old[0], now[1] - old[1]) < 5) return;
    moved.current = true;
    fingers.current.set(event.pointerId, now);
    const other = [...fingers.current].find(([id]) => id !== event.pointerId)?.[1];
    const metres = (middle.span / size.wide) * (other ? 0.5 : 1);
    const by = other
      ? Math.hypot(old[0] - other[0], old[1] - other[1]) /
        Math.max(20, Math.hypot(now[0] - other[0], now[1] - other[1]))
      : 1;
    setMiddle((one) =>
      kept({
        x: one.x - (now[0] - old[0]) * metres,
        z: one.z - (now[1] - old[1]) * metres,
        span: one.span * by,
      }),
    );
  };
  const up = (event: PointerEvent) => {
    const known = fingers.current.delete(event.pointerId);
    if (!known || moved.current || event.type !== "pointerup") return;
    const { left, top, width, height } = page.current!.getBoundingClientRect();
    const metres = middle.span / width;
    pickAt([
      middle.x + (event.clientX - left - width / 2) * metres,
      middle.z + (event.clientY - top - height / 2) * metres,
    ]);
  };

  return (
    <div className="relative">
      <canvas
        className="block h-[min(26rem,62dvh)] lg:h-[min(44rem,70dvh)] w-full cursor-crosshair touch-none rounded-field shadow-card"
        ref={page}
        tabIndex={0}
        role="application"
        aria-label={words.map}
        onFocus={(event) => setMarked(event.currentTarget.matches(":focus-visible"))}
        onBlur={() => setMarked(false)}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={(event) => {
          const step = middle.span * 0.12;
          const ways: Record<string, Point> = {
            ArrowLeft: [-step, 0],
            ArrowRight: [step, 0],
            ArrowUp: [0, -step],
            ArrowDown: [0, step],
          };
          const way = ways[event.key];
          if (way) setMiddle((old) => kept({ ...old, x: old.x + way[0], z: old.z + way[1] }));
          else if (event.key === "+" || event.key === "=") grow(0.7);
          else if (event.key === "-") grow(1 / 0.7);
          else if (event.key === "Enter") pickAt([middle.x, middle.z]);
          else return;
          setMarked(true);
          event.preventDefault();
        }}
      />
      <div className="absolute top-2.5 right-2.5 grid gap-1.5 [&_button]:grid [&_button]:size-11 [&_button]:place-items-center [&_button]:rounded-field [&_button]:bg-paper [&_button]:text-2xl [&_button]:leading-none [&_button]:shadow-card [&_button]:transition [&_button]:hover:bg-sand [&_button]:active:scale-95">
        <button type="button" aria-label={words.nearer} onClick={() => grow(0.6)}>
          +
        </button>
        <button type="button" aria-label={words.farther} onClick={() => grow(1 / 0.6)}>
          −
        </button>
      </div>
      <b
        aria-hidden
        className="pointer-events-none absolute top-2.5 left-2.5 grid justify-items-center rounded-field bg-paper px-2.5 py-1 leading-tight shadow-card"
      >
        <span className="text-brick">▲</span>
        {north}
      </b>
      <p className="mt-2 text-sm text-soft">{words.legend}</p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {(
          [
            ["#a9603c", words.legendLandmark],
            ["#c69f6f", words.legendHouse],
            [COLOURS.grove, words.legendGrove],
            [COLOURS.chosen, words.legendChosen],
            ...(next.length ? [[NEXT, words.legendNext] as const] : []),
          ] as const
        ).map(([colour, name]) => (
          <li key={name} className="flex items-center gap-1.5">
            <span className="size-3.5 rounded-sm" style={{ background: colour }} />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A word on the map. */
interface Name {
  text: string;
  at: Point;
  kind: "landmark" | "area" | "street";
  /** The landmark it belongs to. */
  id?: string;
  /** It is only written when the map shows no more metres than this. */
  until: number;
  /** For streets: how steep it lies, in radians. */
  lean?: number;
}

/** Every name that helps to find one's way: landmarks, streets, and the old town. */
function namesOf(
  { landmarks, streets }: TownFiles,
  language: "ar" | "fr" | "en",
  oldTown: string,
): Name[] {
  const places = landmarks.flatMap(({ id, at, name, shows }): Name[] =>
    !at
      ? []
      : id === "ksar"
        ? [{ text: oldTown, at: [at[0], at[2]], kind: "area", until: 3200 }]
        : [
            {
              text: name[language],
              at: [at[0], at[2]],
              kind: shows === "land" ? "area" : "landmark",
              id,
              until: 2600,
            },
          ],
  );
  const roads = streets.streets.flatMap(({ name, line }): Name[] => {
    if (!name || line.length < 2) return [];
    const middle = Math.floor((line.length - 1) / 2);
    const [a, b] = [line[middle]!, line[middle + 1]!];
    let lean = Math.atan2(b[1] - a[1], b[0] - a[0]);
    // Never upside down.
    if (Math.abs(lean) > Math.PI / 2) lean -= Math.sign(lean) * Math.PI;
    const at: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return [{ text: name, at, kind: "street", until: 1100, lean }];
  });
  return [...places, ...roads];
}

/** Writes the names. Where two would lie on each other, the more important one stays. */
function write(
  to: CanvasRenderingContext2D,
  names: readonly Name[],
  spots: readonly Spot[],
  onPage: (at: Point) => Point,
  { wide, high, span }: { wide: number; high: number; span: number },
) {
  // The compass and the buttons lie in the corners.
  const taken: [number, number, number, number][] = [
    [0, 0, 64, 66],
    [wide - 64, 0, wide, 112],
  ];
  const weight = (one: Name) =>
    one.id !== undefined && spots.some(({ landmark }) => landmark === one.id)
      ? 0
      : { area: 1, landmark: 2, street: 3 }[one.kind];
  to.textAlign = "center";
  to.textBaseline = "middle";
  to.lineJoin = "round";
  for (const one of [...names].sort((a, b) => weight(a) - weight(b))) {
    const isChosen = weight(one) === 0;
    if (span > one.until && !isChosen) continue;
    const [x, y] = onPage(one.at);
    if (x < -40 || y < -20 || x > wide + 40 || y > high + 20) continue;
    const points = isChosen ? 15 : one.kind === "area" ? 14 : one.kind === "street" ? 12 : 13;
    to.font = `${one.kind === "street" ? 400 : 600} ${points}px Plex, system-ui, "Segoe UI", Tahoma, sans-serif`;
    const half = to.measureText(one.text).width / 2 + 3;
    // Beside the dot, and inside the picture.
    const dy = one.kind === "landmark" || isChosen ? 17 : 0;
    const cx = one.lean === undefined ? Math.min(wide - half, Math.max(half, x)) : x;
    const cy = y + dy;
    const reach = one.lean === undefined ? [half, points * 0.75] : [half * 0.8, half * 0.8];
    const box = [cx - reach[0]!, cy - reach[1]!, cx + reach[0]!, cy + reach[1]!] as [
      number,
      number,
      number,
      number,
    ];
    if (taken.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]))
      continue;
    taken.push(box);
    to.save();
    to.translate(cx, cy);
    if (one.lean !== undefined) to.rotate(one.lean);
    to.lineWidth = 4;
    to.strokeStyle = "rgb(255 252 245 / 0.94)";
    to.strokeText(one.text, 0, 0);
    to.fillStyle = isChosen
      ? "#174a6d"
      : one.kind === "area"
        ? "#5c4a2f"
        : one.kind === "street"
          ? "#65564a"
          : "#5e1a12";
    to.fillText(one.text, 0, 0);
    to.restore();
  }
}

function draw(
  canvas: HTMLCanvasElement,
  { ground, streets, houses, landmarks }: TownFiles,
  { x, z, span }: Middle,
  spots: readonly Spot[],
  next: readonly Spot[],
  marked: boolean,
  names: readonly Name[],
) {
  const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
  const sharp = Math.min(devicePixelRatio, 2);
  canvas.width = Math.round(wide * sharp);
  canvas.height = Math.round(high * sharp);
  const to = canvas.getContext("2d")!;
  const scale = wide / span;
  const [left, top] = [x - span / 2, z - high / scale / 2];
  to.fillStyle = COLOURS.land;
  to.fillRect(0, 0, canvas.width, canvas.height);
  to.setTransform(sharp * scale, 0, 0, sharp * scale, -left * scale * sharp, -top * scale * sharp);
  const plan = planOf(ground, streets);
  to.drawImage(plan, REACH.x0, REACH.z0, plan.width / SCALE, plan.height / SCALE);
  const trace = (ring: readonly Point[]) => {
    ring.forEach(([px, pz], i) => (i ? to.lineTo(px, pz) : to.moveTo(px, pz)));
    to.closePath();
  };
  // Far away the houses would only be a haze.
  if (span < 1500) {
    to.beginPath();
    for (const { ring } of houses) {
      const { x0, z0, x1, z1 } = boxOf(ring);
      if (x1 > left && x0 < left + span && z1 > top && z0 < top + high / scale) trace(ring);
    }
    to.fillStyle = "#c69f6f";
    to.fill();
    to.lineWidth = 1 / scale;
    to.strokeStyle = "#8a6a45";
    to.stroke();
  }
  to.beginPath();
  for (const { shows, ground: rings } of landmarks)
    if (shows === "model") for (const ring of rings) trace(ring);
  to.fillStyle = "#a9603c";
  to.fill();
  to.beginPath();
  for (const { parts } of next) for (const { ring } of parts) trace(ring);
  to.fillStyle = NEXT;
  to.fill();
  to.lineWidth = 2 / scale;
  to.strokeStyle = COLOURS.chosen;
  to.stroke();
  to.beginPath();
  for (const { parts } of spots) for (const { ring } of parts) trace(ring);
  to.fillStyle = COLOURS.chosen;
  to.fill();
  // The walls between them stay visible.
  if (spots.length > 1) {
    to.strokeStyle = "#fff";
    to.stroke();
  }

  to.setTransform(sharp, 0, 0, sharp, 0, 0);
  const dot = ([px, pz]: Point, isChosen: boolean) => {
    to.beginPath();
    to.arc((px - left) * scale, (pz - top) * scale, isChosen ? 7 : 4, 0, 7);
    to.fillStyle = isChosen ? COLOURS.chosen : COLOURS.mark;
    to.fill();
    to.lineWidth = 1.5;
    to.strokeStyle = "#fff";
    to.stroke();
  };
  for (const { at } of landmarks) if (at) dot([at[0], at[2]], false);
  for (const { at } of spots) dot(at, true);
  write(to, names, spots, ([px, pz]) => [(px - left) * scale, (pz - top) * scale], {
    wide,
    high,
    span,
  });
  // The middle, for those who use the keyboard.
  if (marked) {
    to.strokeStyle = COLOURS.you;
    to.lineWidth = 2;
    to.beginPath();
    to.moveTo(wide / 2 - 10, high / 2);
    to.lineTo(wide / 2 + 10, high / 2);
    to.moveTo(wide / 2, high / 2 - 10);
    to.lineTo(wide / 2, high / 2 + 10);
    to.stroke();
  }
}

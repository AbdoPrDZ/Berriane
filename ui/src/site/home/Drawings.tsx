// Three small drawings that move, made of knots like a carpet: choosing a house, giving pictures, and the building that comes of them.

import { useEffect, useState } from "react";
import { centreOf, type Point } from "../../core/shapes.ts";
import { loadHouses } from "../../data/load.ts";
import { isCalm } from "../../store/settings.ts";
import { classes } from "../kit/basics.tsx";

const [INK, RED, GREEN, OCHRE, SAND] = ["#241c1a", "#a3182b", "#47681f", "#c6861f", "#e4c89b"];
const FRAME = "size-full [&_*]:[transform-box:fill-box] [&_*]:[transform-origin:center]";

/** The part of the old town that is drawn: its middle, and metres from there to the edges. */
const PART = { x: -8, z: -96, wide: 52, high: 39 };

/** The real houses around the old souk, seen from above. One after the other is chosen. */
export function Choosing({ runs }: { runs: boolean }) {
  const [houses, setHouses] = useState<{ path: string; at: Point; far: number }[]>([]);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let gone = false;
    loadHouses().then(
      (all) => {
        if (gone) return;
        const near = all
          .map(({ ring }) => ({
            ring: ring.map(([x, z]): Point => [x - PART.x + PART.wide, z - PART.z + PART.high]),
          }))
          .filter(({ ring }) =>
            ring.some(([x, z]) => x > 0 && z > 0 && x < PART.wide * 2 && z < PART.high * 2),
          );
        setHouses(
          near.map(({ ring }) => {
            const at = centreOf(ring);
            return {
              path: `M${ring.map(([x, z]) => `${x.toFixed(1)} ${z.toFixed(1)}`).join("L")}Z`,
              at,
              far: Math.hypot(at[0] - PART.wide, at[1] - PART.high),
            };
          }),
        );
      },
      (error: unknown) => console.warn(error),
    );
    return () => {
      gone = true;
    };
  }, []);
  useEffect(() => {
    if (!runs || isCalm()) return;
    const each = setInterval(() => setTurn((old) => old + 1), 1900);
    return () => clearInterval(each);
  }, [runs]);
  // Houses in the middle of the picture, far enough from each other for a real movement.
  const choices = houses.filter(({ at: [x, z] }) => x > 22 && x < 82 && z > 26 && z < 66);
  const chosen = choices[(turn * 7 + 3) % Math.max(1, choices.length)];
  return (
    <svg
      viewBox={`0 0 ${PART.wide * 2} ${PART.high * 2}`}
      className="size-full overflow-hidden rounded-3xl bg-[#fff8ea] shadow-[inset_0_0_0_1px_rgb(36_28_26/0.12)]"
      aria-hidden
    >
      {houses.map((one) => (
        <path
          key={one.path}
          d={one.path}
          fill={one === chosen ? RED : SAND}
          stroke="#fff8ea"
          strokeWidth="0.7"
          strokeLinejoin="round"
          className={classes(
            "transition-[fill,opacity,scale] duration-700 ease-soft [transform-box:fill-box] [transform-origin:center]",
            !runs && "scale-50 opacity-0",
          )}
          style={{ transitionDelay: runs && turn === 0 ? `${one.far * 12}ms` : "0ms" }}
        />
      ))}
      {chosen && (
        <g
          className={classes(
            "transition-[transform,opacity] duration-900 ease-weave",
            !runs && "opacity-0",
          )}
          style={{ transform: `translate(${chosen.at[0]}px, ${chosen.at[1]}px)` }}
        >
          <ellipse rx="3" ry="1.2" fill={INK} opacity="0.35" />
          {/* Dark with a light edge, so it stands out from every house. */}
          <path
            d="M0 0c-4-5.500-6.500-8.500-6.500-12a6.500 6.500 0 0 1 13 0c0 3.500-2.500 6.500-6.500 12z"
            fill={INK}
            stroke="#fffcf5"
            strokeWidth="1"
          />
          <circle cy="-12" r="2.600" fill={OCHRE} />
        </g>
      )}
    </svg>
  );
}

/** Photographs fly in, and a building of lines comes out of them. */
export function Giving({ runs }: { runs: boolean }) {
  return (
    <svg viewBox="0 0 210 160" className={FRAME} aria-hidden data-runs={runs}>
      {[RED, GREEN, OCHRE].map((colour, i) => (
        <g key={colour} className="draw-photo" style={{ animationDelay: `${i * 260}ms` }}>
          <rect
            x={12 + i * 13}
            y={22 + i * 24}
            width="62"
            height="46"
            rx="3"
            fill="#fffcf5"
            stroke={INK}
          />
          <rect
            x={17 + i * 13}
            y={27 + i * 24}
            width="52"
            height="30"
            fill={colour}
            opacity="0.85"
          />
          <path
            d={`M${17 + i * 13} ${57 + i * 24}l14-14 10 9 9-12 19 17z`}
            fill={INK}
            opacity="0.45"
          />
        </g>
      ))}
      <path
        d="M112 80h22M128 73l7 7-7 7"
        fill="none"
        stroke={INK}
        strokeWidth="3"
        strokeLinecap="round"
        className="draw-line"
        pathLength="1"
      />
      {["M150 60l28-14 24 12-28 14z", "M150 60v44l24 14V72z", "M202 58v44l-28 16V72z"].map(
        (path, i) => (
          <path
            key={path}
            d={path}
            fill={[SAND, OCHRE, RED][i]}
            fillOpacity="0.55"
            stroke={INK}
            strokeWidth="2"
            strokeLinejoin="round"
            pathLength="1"
            className="draw-line"
            style={{ animationDelay: `${700 + i * 260}ms` }}
          />
        ),
      )}
    </svg>
  );
}

/** The old minaret and its houses, laid knot by knot. */
export function Building({ runs }: { runs: boolean }) {
  const knots: { x: number; y: number; colour: string }[] = [];
  const rows = 18;
  for (let y = 0; y < rows; y++) {
    // It gets narrower towards the top.
    const half = 1 + Math.round((y / rows) * 2.4);
    for (let x = -half; x <= half; x++)
      knots.push({ x: 13 + x, y, colour: x > 0 ? "#b97a1a" : OCHRE });
  }
  for (const x of [12, 14]) knots.push({ x, y: -1, colour: OCHRE });
  for (let x = 0; x < 26; x++) {
    if (x > 8 && x < 18) continue;
    const high = [5, 7, 6, 4][Math.floor(x / 3) % 4]!;
    for (let y = rows - high; y < rows; y++)
      knots.push({
        x,
        y,
        colour: (x * 7 + y * 3) % 11 === 0 ? INK : x % 3 ? SAND : "#d8b283",
      });
  }
  return (
    <svg viewBox="-2 -14 212 162" className={FRAME} aria-hidden data-runs={runs}>
      {knots.map(({ x, y, colour }, i) => (
        <rect
          key={i}
          x={x * 8}
          y={y * 8}
          width="8.200"
          height="8.200"
          fill={colour}
          className="draw-knot"
          style={{ animationDelay: `${(rows - y) * 70 + ((x * 37) % 9) * 22}ms` }}
        />
      ))}
      <path d="M0 146h208" stroke={RED} strokeWidth="3" />
    </svg>
  );
}

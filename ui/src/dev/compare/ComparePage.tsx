import { useEffect, useMemo, useState } from "react";
import records from "../../../../data/photos.json";
import { project } from "../../core/camera-fit.ts";
import type { Ground } from "../../core/ground.ts";
import { fitPhoto, hillAt, inWidths, type Photo } from "../../core/photo-fit.ts";
import { loadGround } from "../../data/load.ts";
import { eyeAddress } from "../../camera/address.ts";

declare const __DOWNLOADS__: string;

const ids = records.photos.map(({ id }) => id);

/** A photograph over the model, with a slider: `/dev/compare?photo=<id>&light=midday`. */
export default function ComparePage() {
  const words = new URLSearchParams(location.search);
  const id = words.get("photo") ?? ids[0]!;
  const light = words.get("light") ?? "midday";
  const photo = records.photos.find((one) => one.id === id) as Photo & {
    file: string;
    why?: string;
  };
  const [ground, setGround] = useState<Ground>();
  const [share, setShare] = useState(Number(words.get("share") ?? 50));
  const [mode, setMode] = useState(words.get("mode") ?? "wipe");
  useEffect(() => void loadGround().then(setGround), []);

  const [wide, tall] = photo.size as [number, number];
  const scale = Math.min(innerWidth / wide, (innerHeight - 44) / tall);
  const fit = useMemo(() => {
    if (!ground || !photo.from) return undefined;
    const heights = (x: number, z: number) => photo.level ?? ground.at(x, z);
    const { eye, miss } = fitPhoto(photo, heights);
    const marks = photo.marks!.map((mark) => {
      const at = mark.at
        ? ([
            mark.at[0]!,
            heights(mark.at[0]!, mark.at[1]!) + (mark.above ?? 0),
            mark.at[1]!,
          ] as const)
        : hillAt(eye, inWidths(photo.size, mark.seen[0]!)[0], mark.hill!, heights);
      return { what: mark.what, seen: mark.seen, here: project(eye, at) };
    });
    return { eye, miss, marks };
  }, [ground, photo]);

  const box = {
    position: "absolute",
    left: 0,
    top: 44,
    width: wide * scale,
    height: tall * scale,
  } as const;
  const cover =
    mode === "wipe" ? { clipPath: `inset(0 ${100 - share}% 0 0)` } : { opacity: share / 100 };
  return (
    <div style={{ background: "#222", color: "#eee", height: "100vh", overflow: "hidden" }}>
      <div
        style={{ height: 44, display: "flex", gap: 12, alignItems: "center", padding: "0 12px" }}
      >
        <select value={id} onChange={({ target }) => (location.search = `?photo=${target.value}`)}>
          {ids.map((one) => (
            <option key={one}>{one}</option>
          ))}
        </select>
        <input
          type="range"
          aria-label="Photograph"
          value={share}
          onChange={({ target }) => setShare(Number(target.value))}
        />
        <button onClick={() => setMode(mode === "wipe" ? "fade" : "wipe")}>{mode}</button>
        {fit ? `${(fit.miss * 100).toFixed(2)} % of the width` : (photo.why ?? "")}
      </div>
      {fit && (
        <iframe
          title="Model"
          src={`/town/?light=${light}&bare#${eyeAddress(fit.eye, tall / wide)}`}
          style={{ ...box, border: 0 }}
        />
      )}
      <img src={`${__DOWNLOADS__}/${photo.file}`} alt="" style={{ ...box, ...cover }} />
      {fit && (
        <svg style={{ ...box, pointerEvents: "none" }} viewBox={`0 0 ${wide} ${tall}`}>
          {fit.marks.map(({ what, seen, here }) => (
            <g key={what} stroke="#f0f" strokeWidth={1.5 / scale} fill="none">
              <title>{what}</title>
              <line
                x1={seen[0]}
                x2={seen[0]}
                y1={(seen[1] ?? tall / 2) - 12}
                y2={(seen[1] ?? tall / 2) + 12}
              />
              {here && (
                <circle
                  cx={here[0] * wide + wide / 2}
                  cy={here[1] * wide + tall / 2}
                  r={6}
                  stroke="#0ff"
                />
              )}
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import database from "../../../../data/landmarks.json";
import { toPlace } from "../../core/place.ts";
import type { Point } from "../../core/shapes.ts";
import type { Street } from "../../core/streets.ts";
import type { House } from "../../core/houses.ts";
import { loadHouses, loadStreets } from "../../data/load.ts";
import type { StreetFile } from "../../data/schemas.ts";
import { planPicture } from "../plan.ts";

const PLAN = { x0: -340, z0: -430, x1: 360, z1: 470 };
const LAYERS = {
  plan: "Official plan",
  open: "Open land and wadis",
  houses: "Houses: real outline or by rule",
  streets: "Streets",
  landmarks: "Landmarks",
};
const COLOURS = { sure: "#0a7d3c", probable: "#d07000", unknown: "#b00020" };

/** The town from above, with everything the data says about places. */
export default function MapPage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState({ x: 40, z: 20, scale: 1 });
  const [file, setFile] = useState<StreetFile>();
  const [houses, setHouses] = useState<House[]>([]);
  const [plan, setPlan] = useState<OffscreenCanvas>();
  const [shown, setShown] = useState({
    plan: true,
    open: true,
    houses: true,
    streets: true,
    landmarks: true,
  });
  const [over, setOver] = useState<Point>();

  useEffect(() => {
    void loadStreets().then(setFile);
    void loadHouses().then(setHouses);
    void planPicture(PLAN.x0, PLAN.z0, PLAN.x1, PLAN.z1, 2).then(setPlan);
  }, []);

  useEffect(() => {
    const page = canvas.current!;
    page.width = innerWidth;
    page.height = innerHeight;
    const to = page.getContext("2d")!;
    const { x, z, scale } = view;
    to.setTransform(scale, 0, 0, scale, page.width / 2 - x * scale, page.height / 2 - z * scale);
    if (plan && shown.plan)
      to.drawImage(plan, PLAN.x0, PLAN.z0, PLAN.x1 - PLAN.x0, PLAN.z1 - PLAN.z0);
    const trace = (line: Point[]) => {
      to.beginPath();
      line.forEach(([px, pz], i) => (i ? to.lineTo(px, pz) : to.moveTo(px, pz)));
    };
    if (file && shown.open) {
      for (const { shapes, kind } of file.open)
        for (const shape of shapes) {
          to.beginPath();
          for (const ring of shape)
            ring.forEach(([px, pz], i) => (i ? to.lineTo(px, pz) : to.moveTo(px, pz)));
          to.fillStyle = kind === "garden" ? "#3a9a3a66" : "#c0803055";
          to.fill("evenodd");
        }
      to.strokeStyle = "#d8b06088";
      for (const { line, width } of file.wadis) {
        trace(line);
        to.lineWidth = width;
        to.stroke();
      }
    }
    if (shown.houses) {
      to.lineWidth = 0.3;
      to.strokeStyle = "#000";
      for (const { ring, sure } of houses) {
        trace([...ring, ring[0]!]);
        to.fillStyle = sure ? "#0a7d3c88" : "#d0700055";
        to.fill();
        to.stroke();
      }
    }
    if (file && shown.streets) {
      to.lineCap = "round";
      for (const { line, width, source } of file.streets as Street[]) {
        trace(line);
        to.strokeStyle = source === "osm" ? "#1668c755" : "#c0177a66";
        to.lineWidth = width;
        to.stroke();
        to.strokeStyle = source === "osm" ? "#1668c7" : "#c0177a";
        to.lineWidth = 0.6;
        to.stroke();
      }
      trace([...file.ring, file.ring[0]!] as Point[]);
      to.strokeStyle = "#222";
      to.lineWidth = 1.2;
      to.setLineDash([6, 4]);
      to.stroke();
      to.setLineDash([]);
    }
    if (!shown.landmarks) return;
    to.font = `${12 / scale}px system-ui`;
    for (const { id, position } of database.landmarks) {
      if (position.lat === null || position.lon === null) continue;
      const place = toPlace(position.lat, position.lon);
      to.fillStyle = COLOURS[position.confidence as keyof typeof COLOURS];
      to.beginPath();
      to.arc(place.x, place.z, 4 / scale, 0, 7);
      to.fill();
      to.fillText(id, place.x + 7 / scale, place.z + 4 / scale);
    }
  }, [view, file, houses, plan, shown]);

  const place = (event: { clientX: number; clientY: number }): Point => [
    view.x + (event.clientX - innerWidth / 2) / view.scale,
    view.z + (event.clientY - innerHeight / 2) / view.scale,
  ];
  return (
    <>
      <canvas
        ref={canvas}
        style={{ background: "#fff", display: "block", touchAction: "none" }}
        onPointerMove={(event) => {
          setOver(place(event));
          if (event.buttons)
            setView((old) => ({
              ...old,
              x: old.x - event.movementX / old.scale,
              z: old.z - event.movementY / old.scale,
            }));
        }}
        onWheel={(event) => {
          const [x, z] = place(event);
          const scale = Math.min(40, Math.max(0.05, view.scale * Math.exp(-event.deltaY / 500)));
          const rest = view.scale / scale;
          setView({ x: x + (view.x - x) * rest, z: z + (view.z - z) * rest, scale });
        }}
      />
      <form style={{ position: "fixed", top: 8, left: 8, background: "#fffd", padding: 8 }}>
        {(Object.keys(LAYERS) as (keyof typeof LAYERS)[]).map((layer) => (
          <label key={layer} style={{ display: "block" }}>
            <input
              type="checkbox"
              checked={shown[layer]}
              onChange={() => setShown((old) => ({ ...old, [layer]: !old[layer] }))}
            />{" "}
            {LAYERS[layer]}
          </label>
        ))}
        <output>
          {over ? `x ${over[0].toFixed(1)}, z ${over[1].toFixed(1)}` : "Move over the map"}
        </output>
      </form>
    </>
  );
}

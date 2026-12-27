import database from "../../../../data/landmarks.json";

declare const __DOWNLOADS__: string;

const { landmarks } = database;

/** One landmark alone, beside its photographs: `/dev/landmark?id=old-minaret&light=midday&far=60`. */
export default function LandmarkPage() {
  const words = new URLSearchParams(location.search);
  const id = words.get("id") ?? "old-minaret";
  const light = words.get("light") ?? "midday";
  const one = landmarks.find((landmark) => landmark.id === id)!;
  const { lat, lon } = one.position as { lat: number; lon: number };
  const x = (lon - 3.765) * 111_320 * Math.cos((32.83 * Math.PI) / 180);
  const z = (32.83 - lat) * 110_900;
  const orbit = words.get("orbit") ?? `${x.toFixed(1)},${z.toFixed(1)},300,14,70`;
  return (
    <div style={{ display: "flex", height: "100vh", background: "#222", color: "#eee" }}>
      <iframe
        title="Model"
        src={`/town/?light=${light}&bare&only=${id}#orbit=${orbit}`}
        style={{ flex: 3, border: 0 }}
      />
      <div style={{ flex: 2, overflow: "auto", padding: 8 }}>
        <select value={id} onChange={({ target }) => (location.search = `?id=${target.value}`)}>
          {landmarks.map((landmark) => (
            <option key={landmark.id}>{landmark.id}</option>
          ))}
        </select>
        <p>{one.appearance?.today}</p>
        <ol start={0}>
          {one.uncertain?.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ol>
        {one.photos.map((photo) => (
          <figure key={photo} style={{ margin: "8px 0" }}>
            <img src={`${__DOWNLOADS__}/${photo}`} alt="" style={{ width: "100%" }} />
            <figcaption>{photo}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

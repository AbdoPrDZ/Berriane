import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { PerspectiveCamera } from "three";
import { fences } from "../world/given/replaced.ts";
import type { Ground } from "../core/ground.ts";
import { turnOf } from "../core/space.ts";
import { StreetMap } from "../core/streets.ts";
import { Paths } from "../core/walk.ts";
import { Walls } from "../core/walls.ts";
import { inBackground } from "../data/background.ts";
import { FILES } from "../data/load.ts";
import type { StreetFile } from "../data/schemas.ts";
import { drone, type Visit } from "../player/visit.ts";
import { usePage } from "../store/page.ts";
import { select } from "../store/select.ts";
import { isCalm, onCalm, useSettings } from "../store/settings.ts";
import { useTexts } from "../store/texts.ts";
import { useView } from "../store/view.ts";
import { progress } from "../store/progress.ts";
import { pick } from "../core/pick.ts";
import { readAddress, type Asked } from "./address.ts";
import { createControls, type Controls } from "./controls.ts";
import { NOTHING } from "./keys.ts";
import { Mover } from "./move.ts";
import { Flight, type Opening } from "./opening.ts";
import { rayOf } from "./pose.ts";
import { moved } from "./where.ts";

/** For the browser tests, which have no other way to know where the visitor is, what they do and where they look. */
function tellWhere({ player, follow }: Visit) {
  const { x, y, z } = player.view().at;
  const { dataset } = document.documentElement;
  dataset.at = [x, y, z].map((n) => n.toFixed(2)).join(" ");
  dataset.motion = player.motion;
  dataset.view = turnOf(follow.heading).toFixed(3);
}

/** Tells the page how far the opening flight is. `gone` is nothing when it is over, or when it was skipped. */
function tellOpening(gone: number | undefined, names: Opening["names"]) {
  const now = useView.getState();
  if (gone === undefined) {
    if (now.opening) useView.setState({ opening: false, passing: undefined });
    return;
  }
  const passing = names.find(({ from, until }) => gone >= from && gone < until)?.landmark;
  if (passing !== now.passing) useView.setState({ passing });
}

/** Moves the eye of the visitor with mouse, touch and keyboard. */
export function Rig({ ground, streets }: { ground: Ground; streets: StreetFile }) {
  const redraw = useThree(({ invalidate }) => invalidate);
  const page = useThree(({ gl }) => gl.domElement);
  const camera = useThree((state) => state.camera) as PerspectiveCamera;
  const mover = useMemo(() => new Mover(ground), [ground]);
  const controls = useRef<Controls>(undefined);
  /** What the opening flight shows, and when. */
  const names = useRef<Opening["names"]>([]);

  const town = useTexts(({ texts }) => texts?.ui.town);
  useEffect(() => {
    if (!town) return;
    page.setAttribute("role", "img");
    page.setAttribute("aria-label", town);
  }, [page, town]);
  useEffect(() => {
    // The keyboard can belong to the picture, and not only to a button.
    page.tabIndex = -1;
    /** The landmark at a point of the picture. */
    const under = (right: number, up: number) =>
      pick(
        mover.pose.eye,
        rayOf(mover.pose, right, up),
        usePage.getState().facts?.landmarks ?? [],
        (x, z) => ground.at(x, z),
      );
    const hands = createControls(page, mover, redraw, {
      tap: (right, up) => select(under(right, up)),
      isThere: (right, up) => under(right, up) !== undefined,
    });
    controls.current = hands;
    /** A place to fly from, asked for before the walls are known. */
    let later: Asked | undefined;
    let gone = false;
    const tell = () => {
      const { mode, canFly, ownEyes } = mover;
      if (mode !== useView.getState().mode) hands.changed();
      useView.setState({ mode, canFly, ownEyes });
      document.documentElement.dataset.mode = mode;
      redraw();
    };
    const look = () => {
      const asked = readAddress(location.hash);
      later = asked && "fly" in asked && !mover.canFly ? asked : undefined;
      if (asked && !later) mover.open(asked);
      tell();
    };
    const away = new AbortController();
    const still = () => (mover.atOnce = isCalm());
    still();
    mover.see(useSettings.getState().ownEyes);
    look();
    useView.setState({
      enter: (mode) => {
        mover.enter(mode);
        tell();
      },
      see: (ownEyes) => {
        mover.see(ownEyes);
        useSettings.getState().change({ ownEyes });
        tell();
      },
      show: (orbit, atOnce) => {
        mover.show(orbit, atOnce);
        tell();
      },
      play: (opening) => {
        names.current = opening.names;
        mover.play(new Flight(opening));
        useView.setState({ opening: true, passing: undefined });
        tell();
      },
      skip: () => {
        mover.skip();
        tell();
      },
      stand: ([x, z, turn, tilt]) => {
        mover.flyAt([x, z], turn, tilt);
        tell();
      },
      press: hands.press,
      hold: hands.hold,
    });
    const askForWalls = () => {
      useView.setState({ noWalls: false });
      inBackground("obstacles", FILES).then(
        (obstacles) => {
          if (gone) return;
          const { barriers, floors } = obstacles;
          fences.know(obstacles);
          const paths = new Paths(ground, new Walls(barriers), floors);
          mover.know(paths, new StreetMap(streets.streets));
          if (later) mover.open(later);
          tell();
        },
        // The overview works without them. The page says so, or a grey button would be a riddle.
        (error: unknown) => {
          console.warn(error);
          if (!gone) useView.setState({ noWalls: true });
        },
      );
    };
    useView.setState({ again: askForWalls });
    askForWalls();
    addEventListener("hashchange", look);
    onCalm(still, away.signal);
    const forget = useSettings.subscribe(still);
    return () => {
      gone = true;
      removeEventListener("hashchange", look);
      away.abort();
      forget();
      hands.dispose();
      drone.now = undefined;
    };
  }, [mover, ground, streets, page, redraw]);

  // Before the ground chooses its pieces.
  useFrame((_, time) => {
    if (mover.step(Math.min(time, 0.05), controls.current?.read() ?? NOTHING, progress.isLit))
      redraw();
    tellOpening(mover.opening, names.current);
    drone.now = mover.drone;
    const here = drone.now?.player.view().at;
    moved({
      x: here?.x ?? mover.pose.eye[0],
      z: here?.z ?? mover.pose.eye[2],
      turn: mover.pose.turn,
      middle: mover.middle,
    });
    if (drone.now) tellWhere(drone.now);
    const { eye, turn, tilt, lean, wide } = mover.pose;
    const [x, y, z] = eye;
    camera.position.set(x, y, z);
    camera.rotation.set(-tilt, -turn, -lean, "YXZ");
    camera.fov = wide;
    // The drone is always near, also high over the town.
    const most = drone.now ? 0.6 : 6;
    camera.near = Math.min(most, Math.max(0.15, (y - ground.at(x, z)) * 0.06));
    camera.far = 24_000;
    camera.updateProjectionMatrix();
  }, -2);
  return null;
}

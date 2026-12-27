import { STICK } from "../camera/controls.ts";
import { useWords } from "../store/texts.ts";
import { useView } from "../store/view.ts";

/** On a touch screen: the stick under the thumb, and buttons to jump and to go faster. */
export function TouchWalk() {
  const words = useWords();
  const { mode, touch, stick, press } = useView();
  if (!touch || mode !== "walk") return null;
  const push = stick ? Math.hypot(stick.dx, stick.dy) : 0;
  const short = push > STICK.run ? STICK.run / push : 1;
  return (
    <>
      {stick && (
        <div className="stick" aria-hidden style={{ left: stick.x, top: stick.y }}>
          <div
            data-runs={push > STICK.run}
            style={{ translate: `${stick.dx * short}px ${stick.dy * short}px` }}
          />
        </div>
      )}
      <div className="leaps">
        <button type="button" onPointerDown={() => press("ShiftLeft")}>
          {words.faster}
        </button>
        <button type="button" onPointerDown={() => press("Space")}>
          {words.jump}
        </button>
      </div>
    </>
  );
}

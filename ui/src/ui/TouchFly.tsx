import { STICK } from "../camera/controls.ts";
import { useWords } from "../store/texts.ts";
import { useView } from "../store/view.ts";

/** On a touch screen: the stick under the thumb, and buttons to go up, down and faster. */
export function TouchFly() {
  const words = useWords();
  const { mode, touch, stick, press, hold } = useView();
  if (!touch || mode !== "fly") return null;
  const push = stick ? Math.hypot(stick.dx, stick.dy) : 0;
  const short = push > STICK.fast ? STICK.fast / push : 1;
  return (
    <>
      {stick && (
        <div className="stick" aria-hidden style={{ left: stick.x, top: stick.y }}>
          <div
            data-runs={push > STICK.fast}
            style={{ translate: `${stick.dx * short}px ${stick.dy * short}px` }}
          />
        </div>
      )}
      <div className="leaps">
        <button type="button" onPointerDown={() => press("ShiftLeft")}>
          {words.faster}
        </button>
        <Held onHold={(yes) => hold("Space", yes)}>{words.up}</Held>
        <Held onHold={(yes) => hold("KeyC", yes)}>{words.down}</Held>
      </div>
    </>
  );
}

/** A button that works for as long as a finger lies on it. */
const Held = ({ onHold, children }: { onHold: (yes: boolean) => void; children: string }) => (
  <button
    type="button"
    onPointerDown={() => onHold(true)}
    onPointerUp={() => onHold(false)}
    onPointerCancel={() => onHold(false)}
    onLostPointerCapture={() => onHold(false)}
  >
    {children}
  </button>
);

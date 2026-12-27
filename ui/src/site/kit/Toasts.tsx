import { create } from "zustand";
import { useAllTexts } from "../../store/texts.ts";
import { classes } from "./basics.tsx";

interface Toast {
  id: number;
  text: string;
  kind: "good" | "bad";
  leaves: boolean;
}
const useToasts = create<{ all: Toast[] }>(() => ({ all: [] }));

let next = 0;
/** As long as in site.css. */
const LEAVES = 200;

const drop = (id: number) => {
  useToasts.setState(({ all }) => ({
    all: all.map((one) => (one.id === id ? { ...one, leaves: true } : one)),
  }));
  setTimeout(
    () => useToasts.setState(({ all }) => ({ all: all.filter((one) => one.id !== id) })),
    LEAVES,
  );
};

/** Says shortly that something worked, or that it did not. Nothing that somebody must read stands only here. */
export function tell(text: string, kind: Toast["kind"] = "good") {
  const id = ++next;
  useToasts.setState(({ all }) => ({
    // The same twice says no more than once.
    all: [...all.filter((one) => one.text !== text).slice(-2), { id, text, kind, leaves: false }],
  }));
  setTimeout(() => drop(id), kind === "good" ? 4_000 : 8_000);
}

export function Toasts() {
  const { account } = useAllTexts();
  const { all } = useToasts();
  return (
    <div
      // Over an open dialog too, which the browser lifts above everything else.
      popover="manual"
      ref={(here) => {
        if (!here) return;
        if (here.matches(":popover-open")) here.hidePopover();
        if (all.length > 0) here.showPopover();
      }}
      className="pointer-events-none fixed inset-x-0 top-auto bottom-0 m-0 w-full border-0 bg-transparent p-4"
    >
      <ul className="mx-auto grid max-w-md gap-2">
        {all.map(({ id, text, kind, leaves }) => (
          <li
            key={id}
            className={classes(
              "pointer-events-auto flex items-center gap-3 rounded-card px-4 py-3 text-white shadow-lift",
              leaves ? "animate-toast-out" : "animate-toast",
              kind === "good" ? "bg-ink" : "bg-alarm",
            )}
          >
            <span aria-hidden className="text-lg leading-none">
              {kind === "good" ? "✓" : "!"}
            </span>
            <span role={kind === "good" ? "status" : "alert"} className="grow">
              {text}
            </span>
            <button
              type="button"
              aria-label={account.close}
              onClick={() => drop(id)}
              className="-me-2 grid size-9 flex-none place-items-center rounded-full text-xl leading-none transition hover:bg-white/15"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

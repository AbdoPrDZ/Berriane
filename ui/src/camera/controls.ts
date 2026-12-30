// What the visitor does with keys, mouse and fingers. The way with a mouse that belongs to the view is taken over from Pr's Land.

import { useSettings } from "../store/settings.ts";
import { useView } from "../store/view.ts";
import { isFast, isMoving, wishOf } from "./keys.ts";
import type { Mover } from "./move.ts";
import type { Wish } from "./pose.ts";

/** Radians for each pixel: the mouse alone, with a button held, and a finger. */
const LOOK = { mouse: 0.0024, drag: 0.005, touch: 0.007 };
/** Some browsers tell of a jump of the mouse that never happened. No hand is so fast, in pixels. */
const JUMP = 400;
/** Pixels from the middle of the stick to the usual speed, and to a faster one. */
export const STICK = { least: 6, full: 48, fast: 78 };
/** The part of a touch screen, from the left, that is the stick. The rest looks around. */
const STICK_SIDE = 0.45;
/** The Escape that gives the mouse back is not a wish to leave, in milliseconds. */
const LEFT = 400;
/** A press that moves no more than so many pixels, and no longer than so many milliseconds, is a tap. */
const TAP = { off: 6, long: 600 };

/** Points of the picture are told from its middle, to the right and up. 1 is its upper edge. */
interface Taps {
  /** Somebody pressed there, without moving the view. */
  tap: (right: number, up: number) => void;
  /** Whether a tap there would find something. */
  isThere: (right: number, up: number) => boolean;
}

interface Finger {
  x: number;
  y: number;
  stick: boolean;
}

export type Controls = ReturnType<typeof createControls>;

/** `redraw` asks for a new picture. */
export function createControls(
  page: HTMLElement,
  mover: Mover,
  redraw: () => void,
  { tap, isThere }: Taps,
) {
  const held = new Set<string>();
  const pressed = new Set<string>();
  const fingers = new Map<number, Finger>();
  const listeners = new AbortController();
  const { signal } = listeners;
  let givenBack = -Infinity;
  /** Where and when a press began that may still be a tap. */
  let press: { x: number; y: number; at: number } | undefined;
  let hover = 0;

  /** The mouse belongs to the view. Without an arrow on the screen it can turn on and on. */
  const isLooking = () => document.pointerLockElement === page;
  async function takeMouse() {
    if (isLooking() || mover.mode === "overview") return;
    try {
      await page.requestPointerLock();
    } catch {
      // Not allowed here, or too soon after Escape. Then the view turns while a button is held.
    }
  }
  function forget() {
    held.clear();
    pressed.clear();
    fingers.clear();
    useView.setState({ stick: undefined });
  }

  function turnBy(dx: number, dy: number, speed: number) {
    if (mover.mode === "overview") mover.drag(dx, dy);
    else {
      const share = speed === LOOK.touch ? 1 : useSettings.getState().mouse;
      mover.look(dx * speed * share, dy * speed * share);
    }
    redraw();
  }

  function spotOf({ clientX, clientY }: PointerEvent): [right: number, up: number] {
    const { left, top, width, height } = page.getBoundingClientRect();
    const half = height / 2;
    return [(clientX - left - width / 2) / half, (top + half - clientY) / half];
  }
  /** An arrow becomes a hand over a landmark. */
  function pointAt(event: PointerEvent) {
    cancelAnimationFrame(hover);
    if (event.pointerType !== "mouse") return;
    hover = requestAnimationFrame(() => {
      const found = mover.mode === "overview" && !fingers.size && isThere(...spotOf(event));
      page.style.cursor = found ? "pointer" : "";
    });
  }

  /** Two fingers move the town and turn it, and bring it nearer. */
  function together(event: PointerEvent, old: Finger, other: Finger) {
    const before = Math.hypot(old.x - other.x, old.y - other.y);
    const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
    const swing =
      Math.atan2(event.clientY - other.y, event.clientX - other.x) -
      Math.atan2(old.y - other.y, old.x - other.x);
    mover.pull((event.clientX - old.x) / 2, (event.clientY - old.y) / 2, page.clientHeight);
    if (mover.mode === "overview") mover.zoom(before / Math.max(after, 1));
    mover.spin(-Math.atan2(Math.sin(swing), Math.cos(swing)));
    redraw();
  }

  document.addEventListener(
    "pointerlockchange",
    () => {
      fingers.clear();
      mover.byHand = isLooking();
      if (!mover.byHand) givenBack = performance.now();
      useView.setState({ looks: mover.byHand });
    },
    { signal },
  );

  page.addEventListener(
    "pointerdown",
    (event) => {
      // The mouse belongs to the view already: there is nothing to hold.
      if (isLooking()) return;
      const touch = event.pointerType === "touch";
      const { left, width } = page.getBoundingClientRect();
      const stick =
        touch &&
        mover.mode === "fly" &&
        event.clientX - left < width * STICK_SIDE &&
        ![...fingers.values()].some((finger) => finger.stick);
      fingers.set(event.pointerId, { x: event.clientX, y: event.clientY, stick });
      const first = fingers.size === 1 && mover.mode === "overview" && event.button === 0;
      press = first ? { x: event.clientX, y: event.clientY, at: event.timeStamp } : undefined;
      page.setPointerCapture(event.pointerId);
      // Only now: while the browser is about to give the mouse to the view, nothing can be captured.
      if (event.pointerType === "mouse" && event.button === 0) void takeMouse();
      useView.setState({
        touch,
        ...(stick && { stick: { x: event.clientX, y: event.clientY, dx: 0, dy: 0 } }),
      });
    },
    { signal },
  );
  page.addEventListener(
    "pointermove",
    (event) => {
      if (isLooking()) {
        const { movementX, movementY } = event;
        if (Math.abs(movementX) > JUMP || Math.abs(movementY) > JUMP) return;
        turnBy(movementX, movementY, LOOK.mouse);
        return;
      }
      const old = fingers.get(event.pointerId);
      if (!old) {
        pointAt(event);
        return;
      }
      if (press) {
        // The view stays where it is until it is clear that somebody drags it.
        if (Math.hypot(event.clientX - press.x, event.clientY - press.y) < TAP.off) return;
        press = undefined;
      }
      const [dx, dy] = [event.clientX - old.x, event.clientY - old.y];
      if (old.stick) {
        useView.setState({ stick: { x: old.x, y: old.y, dx, dy } });
        redraw();
        return;
      }
      const other = [...fingers].find(([id, one]) => id !== event.pointerId && !one.stick)?.[1];
      if (other && mover.mode !== "fly") together(event, old, other);
      else if (
        mover.mode !== "fly" &&
        event.pointerType === "mouse" &&
        (event.buttons & 6 || event.shiftKey)
      ) {
        mover.pull(dx, dy, page.clientHeight);
        redraw();
      } else turnBy(dx, dy, event.pointerType === "touch" ? LOOK.touch : LOOK.drag);
      Object.assign(old, { x: event.clientX, y: event.clientY });
    },
    { signal },
  );
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"] as const)
    page.addEventListener(
      name,
      (event) => {
        if (fingers.get(event.pointerId)?.stick) useView.setState({ stick: undefined });
        if (press && name === "pointerup" && event.timeStamp - press.at < TAP.long)
          tap(...spotOf(event));
        press = undefined;
        fingers.delete(event.pointerId);
      },
      { signal },
    );
  page.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const lines = event.deltaMode === 1 ? 30 : 1;
      mover.zoom(Math.exp(event.deltaY * lines * 0.0011));
      redraw();
    },
    { signal, passive: false },
  );
  page.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });

  window.addEventListener(
    "keydown",
    (event) => {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.code === "Escape") {
        // The first one gives the mouse back, and the next one leads to the overview.
        if (isLooking()) document.exitPointerLock();
        else if (performance.now() - givenBack > LEFT) useView.getState().enter("overview");
        return;
      }
      if (isTyping(event)) return;
      if (event.code === "KeyV" && mover.mode === "fly") {
        if (!event.repeat) useView.getState().see(!mover.ownEyes);
        return;
      }
      if (!isFast(event.code) && !isMoving(event.code, mover.mode)) return;
      if (!event.repeat) pressed.add(event.code);
      held.add(event.code);
      if (!isFast(event.code)) event.preventDefault();
      redraw();
    },
    { signal },
  );
  window.addEventListener("keyup", (event) => held.delete(event.code), { signal });
  // A button that was clicked would keep the space bar and the arrows. With the keyboard (detail 0) it keeps them.
  window.addEventListener(
    "click",
    (event) => {
      const has = document.activeElement;
      if (!event.detail || mover.mode === "overview" || has?.closest(".panel")) return;
      if (has?.matches("button, input[type=radio], input[type=checkbox]"))
        page.focus({ preventScroll: true });
    },
    { signal },
  );
  // A key that is let go in another window never tells this one.
  window.addEventListener("blur", forget, { signal });

  return {
    /** What was asked for since the last picture. */
    read(): Wish {
      const wish = wishOf(held, mover.mode, pressed);
      pressed.clear();
      const { stick } = useView.getState();
      const push = stick ? Math.hypot(stick.dx, stick.dy) : 0;
      if (stick && push > STICK.least) {
        const size = Math.min(1, push / STICK.full) / push;
        wish.right = stick.dx * size;
        wish.ahead = -stick.dy * size;
        wish.fast ||= push > STICK.fast;
      }
      return wish;
    },
    /** For the buttons on a touch screen. */
    press: (key: "ShiftLeft") => {
      pressed.add(key);
      redraw();
    },
    /** The same for keys that work for as long as a finger holds them. */
    hold: (key: "Space" | "KeyC", yes: boolean) => {
      if (yes) held.add(key);
      else held.delete(key);
      redraw();
    },
    /** Another way of moving begins. */
    changed() {
      forget();
      if (mover.mode === "overview" && isLooking()) document.exitPointerLock();
      // Otherwise the button that was just pressed would keep the space bar for itself.
      else if (mover.mode === "fly") page.focus({ preventScroll: true });
    },
    dispose() {
      listeners.abort();
      cancelAnimationFrame(hover);
      if (isLooking()) document.exitPointerLock();
      useView.setState({ looks: false, stick: undefined });
    },
  };
}

/** Fields for text take every key. Buttons and choices only take the ones that work them. */
const isTyping = ({ target, code }: KeyboardEvent) => {
  if (!(target instanceof HTMLElement)) return false;
  if (/^(TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable) return true;
  if (target instanceof HTMLInputElement && !/^(radio|checkbox|button)$/.test(target.type))
    return true;
  return /^(INPUT|BUTTON)$/.test(target.tagName) && /^(Arrow|Space|Enter)/.test(code);
};

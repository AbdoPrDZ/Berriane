/** What one picture on the screen cost. */
export interface Picture {
  calls: number;
  triangles: number;
  /** Milliseconds since the picture before it. The browser shows pictures at fixed moments, so this goes in steps. */
  time: number;
  /** Milliseconds of work: from the first line of the page until the graphics card has finished. */
  work: number;
}

/**
 * Runs in the page before anything else, and writes down every picture in `window.pictures`. It listens to WebGL
 * itself. So it also counts shadows and finishing, and the published page needs no door for it.
 *
 * It is sent to the browser as text, so it can use nothing from outside.
 */
export function listen() {
  const pictures: Picture[] = [];
  let last: WebGL2RenderingContext | undefined;
  const point = new Uint8Array(4);
  Object.assign(window, { pictures });
  let now: Omit<Picture, "time" | "work"> = { calls: 0, triangles: 0 };

  const count = (gl: WebGL2RenderingContext, mode: number, corners: number, copies = 1) => {
    last = gl;
    now.calls++;
    if (mode === gl.TRIANGLES) now.triangles += (corners / 3) * copies;
    else if (mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN)
      now.triangles += Math.max(0, corners - 2) * copies;
  };

  /** Runs `before` in front of a method. */
  const tap = (owner: object, name: string, before: (self: never, args: never) => void) => {
    const methods = owner as Record<string, (...args: unknown[]) => unknown>;
    const real = methods[name]!;
    methods[name] = function (this: unknown, ...args: unknown[]) {
      before(this as never, args as never);
      return real.apply(this, args);
    };
  };
  type GL = WebGL2RenderingContext;
  const all = WebGL2RenderingContext.prototype;
  tap(all, "drawArrays", (gl: GL, [mode, , n]: number[]) => count(gl, mode!, n!));
  tap(all, "drawElements", (gl: GL, [mode, n]: number[]) => count(gl, mode!, n!));
  tap(all, "drawRangeElements", (gl: GL, [mode, , , n]: number[]) => count(gl, mode!, n!));
  tap(all, "drawArraysInstanced", (gl: GL, [mode, , n, copies]: number[]) =>
    count(gl, mode!, n!, copies),
  );
  tap(all, "drawElementsInstanced", (gl: GL, [mode, n, , , copies]: number[]) =>
    count(gl, mode!, n!, copies),
  );

  // Three.js draws a BatchedMesh with these: many shapes in one call.
  // eslint-disable-next-line @typescript-eslint/unbound-method -- it is called with its own `this` below
  const getExtension = all.getExtension as (this: GL, name: string) => object | null;
  const tapped = new WeakSet<object>();
  all.getExtension = function (this: GL, name: string) {
    const extension = getExtension.call(this, name);
    if (name !== "WEBGL_multi_draw" || !extension || tapped.has(extension)) return extension;
    tapped.add(extension);
    type Many = [mode: number, ...rest: (number | Int32Array)[]];
    const many = (counts: number, amount: number, copies?: number) => (_: object, args: Many) => {
      const list = args[counts] as Int32Array;
      const each = copies === undefined ? undefined : (args[copies] as Int32Array);
      const before = now.calls;
      for (let i = 0; i < (args[amount] as number); i++)
        count(this, args[0], list[i]!, each?.[i] ?? 1);
      now.calls = before + 1;
    };
    tap(extension, "multiDrawArraysWEBGL", many(3, 5));
    tap(extension, "multiDrawElementsWEBGL", many(1, 6));
    tap(extension, "multiDrawArraysInstancedWEBGL", many(3, 7, 5));
    tap(extension, "multiDrawElementsInstancedWEBGL", many(1, 8, 6));
    return extension;
  } as typeof all.getExtension;

  // A page draws one picture in one call of this. Without the limit of the screen the next picture begins as soon as the
  // page and the graphics card allow it, so the time from one to the next is what a picture costs the visitor. The clock
  // of the card itself (EXT_disjoint_timer_query) often gives no answer in this browser.
  const real = window.requestAnimationFrame.bind(window);
  let before = 0;
  window.requestAnimationFrame = (draw) =>
    real((time) => {
      const picture = (now = { calls: 0, triangles: 0 });
      const begun = performance.now();
      draw(time);
      if (picture.calls === 0) return;
      // Asking for one point makes the page wait until everything is drawn.
      last!.readPixels(0, 0, 1, 1, last!.RGBA, last!.UNSIGNED_BYTE, point);
      const end = performance.now();
      pictures.push({ ...picture, time: end - before, work: end - begun });
      before = end;
    });
}

/** Keeps the picture moving a little, so every one is drawn anew. Works without the focus of the window. */
export function stir() {
  let up = 1;
  const next = () => {
    up = -up;
    document
      .querySelector("canvas[data-engine]")
      ?.dispatchEvent(new WheelEvent("wheel", { deltaY: 3 * up, bubbles: true, cancelable: true }));
    requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
}

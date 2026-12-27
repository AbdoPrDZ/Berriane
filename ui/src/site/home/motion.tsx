// How the home page moves: words that come out of their line, things that follow the scroll bar, numbers that roll.

import { useEffect, useRef, useState, type RefObject } from "react";
import { isCalm } from "../../store/settings.ts";
import { classes } from "../kit/basics.tsx";

/** Whether something is in view. With `once` it stays true. */
export function useSeen<Page extends HTMLElement>(once = true, share = 0.25) {
  const page = useRef<Page>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watch = new IntersectionObserver(
      ([entry]) => {
        const isSeen = entry!.isIntersecting;
        if (isSeen || !once) setSeen(isSeen);
        if (isSeen && once) watch.disconnect();
      },
      { threshold: share },
    );
    watch.observe(page.current!);
    return () => watch.disconnect();
  }, [once, share]);
  return [page, seen] as const;
}

/**
 * Tells how far something has come through the window: 0 when its upper edge comes in below, 1 when its lower edge leaves above. It writes
 * into the page itself, because React would be too slow for every step of the scroll bar.
 */
export function useScrolled(
  page: RefObject<HTMLElement | null>,
  tell: (at: number, page: HTMLElement) => void,
) {
  const teller = useRef(tell);
  useEffect(() => {
    teller.current = tell;
  });
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      const one = page.current;
      if (!one) return;
      const { top, height } = one.getBoundingClientRect();
      teller.current(Math.min(1, Math.max(0, (innerHeight - top) / (height + innerHeight))), one);
    };
    const follow = () => (frame ||= requestAnimationFrame(look));
    look();
    addEventListener("scroll", follow, { passive: true });
    addEventListener("resize", follow);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", follow);
      removeEventListener("resize", follow);
    };
  }, [page]);
}

/** A sentence whose words come up out of their line, one after the other. Arabic letters are joined, so words are never taken apart. */
export function Words({ text, seen, wait = 0 }: { text: string; seen: boolean; wait?: number }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {text.split(" ").map((one, i) => (
          <span key={i}>
            {/* Room for what hangs below the line, and for the signs over Arabic letters. */}
            <span className="-my-[0.22em] inline-block overflow-clip py-[0.22em] align-bottom">
              <span
                className={classes(
                  "word",
                  !seen && "translate-y-full rotate-6 opacity-0 blur-[6px]",
                )}
                style={{ transitionDelay: `${wait + i * 45}ms` }}
              >
                {one}
              </span>
            </span>{" "}
          </span>
        ))}
      </span>
    </>
  );
}

/** A long sentence that is lit word by word while it is scrolled. */
export function Lit({ text }: { text: string }) {
  const page = useRef<HTMLParagraphElement>(null);
  const words = text.split(" ");
  useScrolled(page, (at, one) => {
    // It is read in the middle of the window.
    const read = isCalm() ? words.length : ((at - 0.24) / 0.36) * words.length;
    one.querySelectorAll<HTMLElement>("[data-word]").forEach((word, i) => {
      word.style.opacity = String(Math.min(1, Math.max(0.55, read - i)));
    });
  });
  return (
    <p
      ref={page}
      className="mx-auto max-w-5xl font-names text-3xl leading-snug font-semibold text-balance sm:text-5xl sm:leading-tight lg:text-6xl"
    >
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((one, i) => (
          <span key={i} data-word className="opacity-55">
            {one}{" "}
          </span>
        ))}
      </span>
    </p>
  );
}

/** A number whose digits roll to their place. Screen readers get the number itself. */
export function Rolled({ value }: { value: number }) {
  const [page, seen] = useSeen<HTMLSpanElement>(true, 0.6);
  const written = value.toLocaleString("en").replaceAll(",", " ");
  return (
    <span ref={page} dir="ltr" className="inline-flex leading-none">
      <span className="sr-only">{written}</span>
      {[...written].map((one, i) =>
        /\d/.test(one) ? (
          <span key={i} aria-hidden className="inline-block h-[1.1em] overflow-hidden">
            <span
              className="block transition-transform duration-[1800ms] ease-soft"
              style={{
                transform: `translateY(${seen ? -Number(one) * 1.1 : 0}em)`,
                transitionDelay: `${i * 110}ms`,
              }}
            >
              {Array.from({ length: 10 }, (_, digit) => (
                <span key={digit} className="block h-[1.1em] leading-[1.1]">
                  {digit}
                </span>
              ))}
            </span>
          </span>
        ) : (
          <span key={i} aria-hidden>
            {one}
          </span>
        ),
      )}
    </span>
  );
}

// The parts that all pages are made of.

import { useId, type ComponentProps, type ReactNode } from "react";
import { Link } from "../router.tsx";

export const classes = (...all: (string | false | undefined)[]) => all.filter(Boolean).join(" ");

const LOOK = {
  main: "bg-brick text-white shadow-card hover:bg-brick-dark",
  quiet: "border border-soft/50 bg-white/60 text-ink hover:border-brick hover:bg-white",
  danger: "bg-alarm text-white shadow-card hover:bg-[#6f150e]",
  /** On the dark bar. */
  light: "bg-wool text-ink hover:bg-white",
  bare: "text-ink hover:bg-ink/8",
};
type Look = keyof typeof LOOK;
const button = (look: Look) =>
  classes(
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-field px-4 py-2 font-semibold no-underline",
    "threads relative isolate text-shadow-none overflow-hidden transition duration-300 ease-soft hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.95] disabled:pointer-events-none disabled:opacity-55",
    LOOK[look],
  );

export function Button({
  look = "main",
  busy = false,
  children,
  className,
  ...rest
}: { look?: Look; busy?: boolean } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...rest}
      disabled={busy || rest.disabled}
      aria-busy={busy || undefined}
      className={classes(button(look), className)}
    >
      {busy && <Spinner />}
      {children}
    </button>
  );
}

export const ButtonLink = ({
  look = "main",
  className,
  ...rest
}: { look?: Look; href: string } & ComponentProps<"a">) => (
  <Link {...rest} className={classes(button(look), className)} />
);

export const TextLink = ({ className, ...rest }: { href: string } & ComponentProps<"a">) => (
  <Link
    {...rest}
    className={classes(
      "font-semibold text-indigo underline decoration-indigo/40 underline-offset-4 transition hover:decoration-indigo",
      className,
    )}
  />
);

export const Spinner = () => (
  <span
    aria-hidden
    className="size-4 animate-spin rounded-full border-2 border-current border-e-transparent"
  />
);

export const Card = ({ className, ...rest }: ComponentProps<"section">) => (
  <section
    {...rest}
    className={classes("widget rounded-card bg-paper p-5 shadow-card sm:p-6", className)}
  />
);

export const Title = ({ children }: { children: ReactNode }) => (
  <h2 className="mb-2 text-xl text-brick">{children}</h2>
);

export const Small = ({ className, ...rest }: ComponentProps<"p">) => (
  <p {...rest} className={classes("text-sm text-soft", className)} />
);

export const Actions = ({ className, ...rest }: ComponentProps<"div">) => (
  <div {...rest} className={classes("mt-4 flex flex-wrap items-center gap-2.5", className)} />
);

const TONES = {
  plain: "bg-sand text-ink",
  good: "bg-leaf text-white",
  dark: "bg-soft text-white",
};
export const Badge = ({
  tone = "plain",
  className,
  ...rest
}: { tone?: keyof typeof TONES } & ComponentProps<"span">) => (
  <span
    {...rest}
    className={classes(
      "inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-semibold",
      TONES[tone],
      className,
    )}
  />
);

/** Where nothing is. Better than an empty place. */
export const Empty = ({ children, action }: { children: ReactNode; action?: ReactNode }) => (
  <Card className="grid justify-items-center gap-3 py-12 text-center">
    <svg viewBox="0 0 64 48" className="h-14 text-brick/60" aria-hidden>
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinejoin="round"
        d="M4 44h56M10 44V26h14v18M24 44V18h16v26M40 44V28h14v16M29 18l1.500-14h4l1.500 14M29 44v-9h6v9"
      />
    </svg>
    <p>{children}</p>
    {action}
  </Card>
);

/** The shape of what is still loading. */
export const Bone = ({ className }: { className?: string }) => (
  <span
    className={classes(
      "block animate-shine rounded-field bg-[linear-gradient(100deg,transparent_35%,rgb(255_255_255/0.75)_50%,transparent_65%)] bg-[length:200%_100%] bg-ink/9",
      className,
    )}
  />
);
export function Bones({ label, count = 3 }: { label: string; count?: number }) {
  return (
    <div role="status" className="grid gap-4">
      <span className="sr-only">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} aria-hidden className="grid gap-3">
          <Bone className="h-5 w-2/5" />
          <Bone className="h-4 w-4/5" />
          <Bone className="h-4 w-3/5" />
        </Card>
      ))}
    </div>
  );
}

const INPUT =
  "w-full rounded-field border-[1.5px] border-soft/70 bg-white px-3 py-2 text-ink transition focus-visible:border-indigo";

/** A label over its field, and a hint under it. */
function Labelled({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="my-4 grid content-start gap-1">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {children}
      {hint && (
        <small id={`${id}-hint`} className="text-sm text-soft">
          {hint}
        </small>
      )}
    </div>
  );
}
interface About {
  label: string;
  hint?: string;
}
export function Field({ label, hint, className, ...input }: About & ComponentProps<"input">) {
  const id = useId();
  return (
    <Labelled id={id} label={label} hint={hint}>
      <input
        id={id}
        required
        aria-describedby={hint && `${id}-hint`}
        {...input}
        className={classes(INPUT, "min-h-11", className)}
      />
    </Labelled>
  );
}
export function TextArea({ label, hint, className, ...area }: About & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Labelled id={id} label={label} hint={hint}>
      <textarea
        id={id}
        dir="auto"
        aria-describedby={hint && `${id}-hint`}
        {...area}
        className={classes(INPUT, "resize-y", className)}
      />
    </Labelled>
  );
}
export function Select({ label, hint, className, ...select }: About & ComponentProps<"select">) {
  const id = useId();
  return (
    <Labelled id={id} label={label} hint={hint}>
      <select
        id={id}
        aria-describedby={hint && `${id}-hint`}
        {...select}
        className={classes(INPUT, "min-h-11", className)}
      />
    </Labelled>
  );
}
export const Check = ({ children, ...input }: ComponentProps<"input">) => (
  <label className="my-4 flex items-start gap-3">
    <input {...input} type="checkbox" className="mt-1 size-5 flex-none accent-brick" />
    <span>{children}</span>
  </label>
);

/** Only robots see this field. */
export const Trap = () => (
  <div className="sr-only" aria-hidden>
    <input name="website" tabIndex={-1} autoComplete="off" />
  </div>
);

/** A few words to choose between, above a list. */
export function Choice<One extends string>({
  label,
  all,
  chosen,
  onChoose,
}: {
  label: string;
  all: readonly (readonly [One, string])[];
  chosen: One;
  onChoose: (one: One) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="mb-5 flex gap-1 overflow-x-auto rounded-card bg-paper p-1.5 shadow-card"
    >
      {all.map(([one, name]) => (
        <button
          key={one}
          type="button"
          aria-pressed={one === chosen}
          onClick={() => onChoose(one)}
          className="min-h-10 flex-none rounded-field px-4 font-semibold transition hover:bg-ink/8 focus-visible:-outline-offset-2 aria-pressed:bg-ink aria-pressed:text-white"
        >
          {name}
        </button>
      ))}
    </div>
  );
}

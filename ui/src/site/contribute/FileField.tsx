import { useState } from "react";
import { useAllTexts } from "../../store/texts.ts";
import { classes, Spinner } from "../kit/basics.tsx";

/** Files are chosen with a click, or dropped here. The real field lies invisible over it, so the keyboard and screen readers find it. */
export function FileField({
  label,
  accept,
  multiple = false,
  busy = false,
  disabled = false,
  onFiles,
}: {
  label: string;
  accept: string;
  multiple?: boolean;
  busy?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => void;
}) {
  const { drop } = useAllTexts().contribute;
  const [over, setOver] = useState(false);
  return (
    <label
      aria-busy={busy}
      className={classes(
        "relative grid justify-items-center gap-1 rounded-card border-2 border-dashed px-4 py-7 text-center transition duration-200",
        "focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-indigo",
        over
          ? "scale-[1.01] border-brick bg-brick/10"
          : "border-soft/50 bg-white/60 hover:bg-white",
        disabled && "opacity-50",
      )}
    >
      <span className="flex items-center gap-2 text-lg font-semibold text-brick">
        {busy ? (
          <Spinner />
        ) : (
          <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
            <path
              d="M12 16V5M7 9.500L12 4.500l5 5M4 17v2.500h16V17"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
        {label}
      </span>
      <span aria-hidden className="text-sm text-soft max-sm:hidden">
        {drop}
      </span>
      <input
        type="file"
        aria-label={label}
        accept={accept}
        multiple={multiple}
        disabled={busy || disabled}
        onDragEnter={() => setOver(true)}
        onDragLeave={() => setOver(false)}
        onDrop={() => setOver(false)}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
      />
    </label>
  );
}

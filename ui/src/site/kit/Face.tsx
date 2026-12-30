import { useState } from "react";
import { faceAddress } from "../../data/server.ts";
import { classes } from "./basics.tsx";

/** The picture of somebody, or the first letter of their name. The name always stands beside it, so a screen reader skips this. */
export function Face({
  name,
  face,
  className = "size-12 text-xl",
}: {
  name: string;
  face: string | null;
  className?: string;
}) {
  /** It can be gone in the meantime. Then the letter is enough. */
  const [gone, setGone] = useState<string>();
  if (face && face !== gone)
    return (
      <img
        src={faceAddress(face)}
        alt=""
        onError={() => setGone(face)}
        className={classes(
          "face flex-none rounded-full bg-brick/12 object-cover transition duration-500 ease-spring group-hover:scale-110",
          className,
        )}
      />
    );
  return (
    <span
      aria-hidden
      className={classes(
        "grid flex-none place-items-center rounded-full bg-brick/12 font-names font-semibold text-brick transition duration-500 ease-spring group-hover:scale-110 group-hover:bg-brick group-hover:text-white",
        className,
      )}
    >
      {[...name][0]?.toUpperCase()}
    </span>
  );
}

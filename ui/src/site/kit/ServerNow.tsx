import { FULL_DISK, type ServerState } from "../../data/public.ts";
import { useAllTexts } from "../../store/texts.ts";
import { classes, Small } from "./basics.tsx";
import { useDate } from "./tasks.tsx";

const GB = 1024 ** 3;

/** How full the disk is, and until when the server is paid. */
export function ServerNow({ server }: { server: ServerState }) {
  const { site } = useAllTexts();
  const date = useDate();
  const { total, used, percent, takesFiles, paidUntil, daysLeft } = server;
  const isOver = daysLeft !== null && daysLeft < 0;
  return (
    <div className="server">
      <p className="flex flex-wrap items-baseline gap-x-3">
        <b className={classes("font-names text-5xl", takesFiles ? "text-brick" : "text-alarm")}>
          <bdi>{percent}%</bdi>
        </b>
        <span>
          {site.diskOf
            .replace("{used}", (used / GB).toFixed(1))
            .replace("{total}", (total / GB).toFixed(1))}
        </span>
      </p>
      <div
        role="meter"
        aria-label={site.diskUsed}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-3 h-3 overflow-hidden rounded-full bg-ink/10"
      >
        <span
          className={classes(
            "block h-full rounded-full transition-[width] duration-700 ease-soft starting:w-0",
            takesFiles ? "bg-brick" : "bg-alarm",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      {!takesFiles && <p className="mt-3 font-semibold text-alarm">{site.noUploads}</p>}
      <Small className="mt-3">{site.serverNowNote.replace("{n}", String(FULL_DISK))}</Small>
      {paidUntil && (
        <div className="paid mt-6 border-t border-line pt-5">
          <p>{site.paidUntil}</p>
          {/* At noon of the visitor, so it is the same day everywhere. */}
          <b className="block font-names text-3xl text-brick">{date(`${paidUntil}T12:00:00`)}</b>
          <p className={classes("mt-1", isOver && "font-semibold text-alarm")}>
            {isOver ? site.paidOver : site.daysLeft.replace("{n}", String(daysLeft))}
          </p>
        </div>
      )}
    </div>
  );
}

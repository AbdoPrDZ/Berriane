import { useEffect, useState } from "react";
import { isAdmin, type Me } from "../../data/account.ts";
import { mayChange, SORTS, STATUSES, type ForTeam, type Status } from "../../data/contribution.ts";
import { fromRoot } from "../../data/root.ts";
import { ask, type Failed } from "../../data/server.ts";
import { useAllTexts } from "../../store/texts.ts";
import { useLandmarks, usePlaceName } from "../contribute/known.ts";
import {
  Actions,
  Bones,
  Button,
  Choice,
  Empty,
  Select,
  Small,
  TextArea,
  TextLink,
} from "../kit/basics.tsx";
import { Dialog, isSure, useClose } from "../kit/Dialog.tsx";
import { Trouble, understood, useAccountWords, useTask } from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";
import { whileLoading } from "../router.tsx";
import { Given } from "./Given.tsx";

interface List {
  contributions: ForTeam[];
  total: number;
}

/** Everything that people sent, for the team. A developer begins with what is accepted. */
export function Review({ me }: { me: Me }) {
  const words = useAllTexts().contribute;
  const { more, asking } = useAccountWords();
  const [{ status, page }, setAsked] = useState<{ status: Status; page: number }>({
    status: me.role === "developer" ? "accepted" : "received",
    page: 0,
  });
  const [list, setList] = useState<List>();
  const [failed, setFailed] = useState<Failed>();
  const placeName = usePlaceName(useLandmarks());
  useEffect(() => {
    let gone = false;
    whileLoading(ask<List>("GET", `contributions?status=${status}&page=${page}`)).then(
      ({ contributions, total }) => {
        if (gone) return;
        setFailed(undefined);
        setList((old) => {
          const before = page && old ? old.contributions : [];
          const known = new Set(before.map(({ id }) => id));
          return {
            contributions: [...before, ...contributions.filter(({ id }) => !known.has(id))],
            total,
          };
        });
      },
      (error: unknown) => gone || setFailed(understood(error)),
    );
    return () => {
      gone = true;
    };
  }, [status, page]);
  const changed = (next: ForTeam) =>
    setList(
      (old) =>
        old && {
          ...old,
          contributions: old.contributions.map((one) => (one.id === next.id ? next : one)),
        },
    );
  return (
    <>
      <Choice
        label={words.state}
        all={STATUSES.map((one) => [one, words[`status-${one}`]] as const)}
        chosen={status}
        onChoose={(one) => {
          if (one === status) return;
          setList(undefined);
          setAsked({ status: one, page: 0 });
        }}
      />
      <Trouble failed={failed} />
      {!list && !failed && <Bones label={asking} />}
      {list?.contributions.length === 0 && <Empty>{words.noneHere}</Empty>}
      <div className="grid grid-cols-1 gap-4">
        {list?.contributions.map((one) => (
          <Given
            key={one.id}
            one={one}
            name={placeName(one.landmark, one.at)}
            more={
              <>
                {" · "}
                <bdi>{one.person ? words.by.replace("{name}", one.person) : words.byNobody}</bdi>
              </>
            }
          >
            <Where at={one.at} />
            <Decide one={one} me={me} name={placeName(one.landmark, one.at)} onChange={changed} />
          </Given>
        ))}
      </div>
      {list && list.contributions.length < list.total && (
        <Actions className="justify-center">
          <Button look="quiet" onClick={() => setAsked({ status, page: page + 1 })}>
            {more}
          </Button>
        </Actions>
      )}
    </>
  );
}

/** The origin of a model, for the developer, and the place in the town. */
function Where({ at }: { at: ForTeam["at"] }) {
  const words = useAllTexts().contribute;
  if (!at) return null;
  return (
    <Small className="mt-3">
      <bdi>{words.origin.replace("{x}", String(at[0])).replace("{z}", String(at[1]))}</bdi>{" "}
      <TextLink
        href={fromRoot(`town/#orbit=${at[0]},${at[1]},20,35,120`).href}
        target="_blank"
        rel="noreferrer"
      >
        {words.inTown}
      </TextLink>
    </Small>
  );
}

function Decide({
  one,
  me,
  name,
  onChange,
}: {
  one: ForTeam;
  me: Me;
  name: string;
  onChange: (one: ForTeam) => void;
}) {
  const words = useAllTexts().contribute;
  const { busy, run } = useTask({ loud: true });
  const [to, setTo] = useState<Exclude<Status, "received">>();
  const { status, id } = one;
  const LABELS = {
    accepted: status === "built" ? words.unbuild : words.accept,
    rejected: words.reject,
    built: words.build,
  };
  const ways = (["accepted", "rejected", "built"] as const).filter(
    // The same again is only good for another sorting.
    (way) => mayChange(me.role, status, way) && !(way === "rejected" && status === "rejected"),
  );
  const clear = async () => {
    const sure = await isSure({
      title: words.clear,
      text: words.clearNote,
      sure: words.clearSure,
      danger: true,
    });
    if (!sure) return;
    await run(async () => {
      await ask("DELETE", `contributions/${id}/files`);
      onChange({ ...one, files: [] });
      tell(words.cleared);
    });
  };
  return (
    <>
      {one.sort && (
        <p className="mt-3">
          {words.sort}: <b>{words[`sort-${one.sort}`]}</b>
        </p>
      )}
      <Actions className="border-t border-line pt-4">
        {ways.map((way) => (
          <Button
            key={way}
            look={way === "rejected" ? "quiet" : "main"}
            aria-haspopup="dialog"
            onClick={() => setTo(way)}
          >
            {LABELS[way]}
          </Button>
        ))}
        {isAdmin(me.role) && one.files.length > 0 && (
          <Button
            look="bare"
            busy={busy}
            className="ms-auto text-alarm"
            onClick={() => void clear()}
          >
            {words.clear}
          </Button>
        )}
      </Actions>
      {to && (
        <Dialog title={`${LABELS[to]}: ${name}`} onClose={() => setTo(undefined)}>
          <Decision one={one} to={to} label={LABELS[to]} onChange={onChange} />
        </Dialog>
      )}
    </>
  );
}

/** The last step: what it is good for, and a word to the sender. */
function Decision({
  one,
  to,
  label,
  onChange,
}: {
  one: ForTeam;
  to: Status;
  label: string;
  onChange: (one: ForTeam) => void;
}) {
  const words = useAllTexts().contribute;
  const account = useAccountWords();
  const close = useClose();
  const { busy, failed, run } = useTask();
  const [note, setNote] = useState(one.note);
  const [sort, setSort] = useState(one.sort ?? (one.kind === "model" ? "town" : "reference"));
  const sorts = to === "accepted" && one.status !== "built";
  return (
    <>
      {sorts && (
        <Select
          label={words.sort}
          value={sort}
          onChange={(event) => setSort(event.target.value as (typeof SORTS)[number])}
        >
          {SORTS.map((each) => (
            <option key={each} value={each}>
              {words[`sort-${each}`]}
            </option>
          ))}
        </Select>
      )}
      <TextArea
        label={words.note}
        hint={words.noteHint}
        rows={3}
        maxLength={1000}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <Trouble failed={failed} />
      <Actions className="justify-end">
        <Button look="quiet" onClick={close}>
          {account.cancel}
        </Button>
        <Button
          look={to === "rejected" ? "danger" : "main"}
          busy={busy}
          onClick={() =>
            void run(async () => {
              const answer = await ask<{ contribution: ForTeam }>(
                "PATCH",
                `contributions/${one.id}`,
                { from: one.status, to, note, ...(to === "accepted" && { sort }) },
              );
              close();
              onChange(answer.contribution);
              tell(words[`status-${to}`]);
            })
          }
        >
          {label}
        </Button>
      </Actions>
    </>
  );
}

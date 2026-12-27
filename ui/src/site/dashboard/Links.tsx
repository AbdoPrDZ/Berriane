import { useState } from "react";
import type { Me, NewLink, OpenLink } from "../../data/account.ts";
import { ask } from "../../data/server.ts";
import { linkAddress } from "../../store/account.ts";
import { Actions, Badge, Bones, Button, Empty, Field, Small } from "../kit/basics.tsx";
import { Dialog, isSure, useClose } from "../kit/Dialog.tsx";
import {
  Form,
  read,
  Trouble,
  useAccountWords,
  useAsked,
  useCopy,
  useDate,
  useTask,
} from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";
import { RoleField } from "./People.tsx";

/** Invitations: a new one, and those that nobody has used yet. */
export function Links({ me }: { me: Me }) {
  const words = useAccountWords();
  const { found, failed, again } = useAsked<{ links: OpenLink[] }>("links");
  const [invites, setInvites] = useState(false);
  const start = (
    <Button aria-haspopup="dialog" onClick={() => setInvites(true)}>
      {words.invite}
    </Button>
  );
  return (
    <>
      {!found && (failed ? <Trouble failed={failed} /> : <Bones label={words.asking} />)}
      {found?.links.length === 0 && <Empty action={start}>{words.noLinks}</Empty>}
      {found && found.links.length > 0 && (
        <>
          <div className="mb-4">{start}</div>
          <ul className="rows grid grid-cols-1 gap-2.5">
            {found.links.map((link) => (
              <Open key={link.id} link={link} onGone={again} />
            ))}
          </ul>
        </>
      )}
      {invites && (
        <Dialog title={words.invite} onClose={() => setInvites(false)}>
          <Invite me={me} onMade={again} />
        </Dialog>
      )}
    </>
  );
}

function Invite({ me, onMade }: { me: Me; onMade: () => Promise<void> }) {
  const words = useAccountWords();
  const close = useClose();
  const { busy, failed, run } = useTask();
  const [fresh, setFresh] = useState<NewLink & { name: string }>();
  if (fresh)
    return (
      <>
        <FreshLink fresh={fresh} name={fresh.name} />
        <Actions className="justify-end">
          <Button look="quiet" onClick={close}>
            {words.close}
          </Button>
        </Actions>
      </>
    );
  return (
    <Form
      onSend={(form) =>
        void run(async () => {
          const { name, role } = read(form, "name", "role");
          const link = await ask<NewLink>("POST", "links", { kind: "invitation", name, role });
          setFresh({ ...link, name: name! });
          await onMade();
        })
      }
    >
      <p>{words.inviteNote}</p>
      <Field label={words.forWhom} name="name" autoComplete="off" maxLength={80} dir="auto" />
      <RoleField initial="contributor" by={me.role} />
      <Trouble failed={failed} />
      <Actions className="justify-end">
        <Button look="quiet" onClick={close}>
          {words.cancel}
        </Button>
        <Button type="submit" busy={busy}>
          {words.makeLink}
        </Button>
      </Actions>
    </Form>
  );
}

function Open({ link, onGone }: { link: OpenLink; onGone: () => Promise<void> }) {
  const words = useAccountWords();
  const date = useDate();
  const { busy, run } = useTask({ loud: true });
  const takeBack = async () => {
    const title = `${words.takeBack}: ${link.name}`;
    if (!(await isSure({ title, text: words.takeBackNote, sure: words.takeBack, danger: true })))
      return;
    await run(async () => {
      await ask("DELETE", `links/${link.id}`);
      tell(words["event-link-back"]);
      await onGone();
    });
  };
  return (
    <li className="widget flex flex-wrap items-center gap-3 rounded-card bg-paper p-4 shadow-card">
      <span className="min-w-0 grow">
        <b className="block truncate">
          <bdi>{link.name}</bdi>
        </b>
        <Small>{words.until.replace("{date}", date(link.expires))}</Small>
      </span>
      <Badge>{link.role ? words[`role-${link.role}`] : words.newPassword}</Badge>
      <Button
        look="quiet"
        busy={busy}
        aria-label={`${words.takeBack}: ${link.name}`}
        onClick={() => void takeBack()}
      >
        {words.takeBack}
      </Button>
    </li>
  );
}

/** A new link and for whom it is. It is seen only now. */
export function FreshLink({ fresh, name }: { fresh: NewLink; name: string }) {
  const words = useAccountWords();
  const date = useDate();
  const copy = useCopy();
  const address = linkAddress(fresh.secret);
  return (
    <div
      role="group"
      aria-label={words.link}
      className="my-4 animate-rise rounded-card bg-sand p-4"
    >
      <p role="status">
        {words.linkNote.replace("{name}", name).replace("{date}", date(fresh.expires))}
      </p>
      <div className="mt-3 flex gap-2">
        <input
          readOnly
          dir="ltr"
          aria-label={words.link}
          value={address}
          onFocus={(event) => event.target.select()}
          className="min-h-11 w-full min-w-0 rounded-field border border-soft/60 bg-white px-3"
        />
        <Button onClick={() => void copy(address)}>{words.copy}</Button>
      </div>
    </div>
  );
}

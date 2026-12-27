import { useState } from "react";
import type { Me, NewLink, OpenLink } from "../data/account.ts";
import { ask } from "../data/server.ts";
import {
  Field,
  Form,
  FreshLink,
  read,
  RoleField,
  Trouble,
  useAccountWords,
  useAsked,
  useDate,
  useTask,
  type Fresh,
} from "./parts.tsx";

/** Invitations: a new one, and those that nobody has used yet. */
export function Links({ me }: { me: Me }) {
  const words = useAccountWords();
  const { found, failed, again } = useAsked<{ links: OpenLink[] }>("links");
  return (
    <div className="beside">
      <Invite me={me} onMade={again} />
      <section className="card">
        <h2>{words.openLinks}</h2>
        <Trouble failed={failed} />
        {found?.links.length === 0 && <p className="small">{words.noLinks}</p>}
        <ul className="rows">
          {found?.links.map((link) => (
            <Open key={link.id} link={link} onGone={again} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Invite({ me, onMade }: { me: Me; onMade: () => void }) {
  const words = useAccountWords();
  const { busy, failed, run } = useTask();
  const [fresh, setFresh] = useState<Fresh>();
  const send = (form: HTMLFormElement) =>
    run(async () => {
      const { name, role } = read(form, "name", "role");
      const link = await ask<NewLink>("POST", "links", { kind: "invitation", name, role });
      setFresh({ ...link, name: name! });
      form.reset();
      onMade();
    });
  return (
    <section className="card">
      <h2>{words.invite}</h2>
      <p className="small">{words.inviteNote}</p>
      <Form onSend={(form) => void send(form)}>
        <Field label={words.forWhom} name="name" autoComplete="off" maxLength={80} dir="auto" />
        <RoleField initial="contributor" by={me.role} />
        <Trouble failed={failed} />
        <div className="actions">
          <button disabled={busy}>{words.makeLink}</button>
        </div>
      </Form>
      {fresh && <FreshLink key={fresh.id} fresh={fresh} />}
    </section>
  );
}

function Open({ link, onGone }: { link: OpenLink; onGone: () => void }) {
  const words = useAccountWords();
  const date = useDate();
  const { busy, failed, run } = useTask();
  return (
    <li>
      <b>
        <bdi>{link.name}</bdi>
      </b>
      <span className="kind">
        {link.role ? words[`role-${link.role}`] : words.newPassword} ·{" "}
        {words.until.replace("{date}", date(link.expires))}
      </span>
      <button
        type="button"
        className="quiet"
        disabled={busy}
        aria-label={`${words.takeBack}: ${link.name}`}
        onClick={() =>
          void run(async () => {
            await ask("DELETE", `links/${link.id}`);
            onGone();
          })
        }
      >
        {words.takeBack}
      </button>
      <Trouble failed={failed} />
    </li>
  );
}

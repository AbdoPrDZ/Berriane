import { useEffect, useState } from "react";
import type { LinkFor, Me } from "../data/account.ts";
import { ask, asFailed, Failed } from "../data/server.ts";
import { signedIn, useLink } from "../store/account.ts";
import {
  Field,
  Form,
  NewPassword,
  NewUsername,
  read,
  Trouble,
  useAccountWords,
  useTask,
} from "./parts.tsx";

const forget = () => useLink.setState({ secret: undefined });

/** What somebody sees who opened an invitation, or a link for a new password. */
export function UseLink({ secret }: { secret: string }) {
  const words = useAccountWords();
  const [link, setLink] = useState<LinkFor | Failed>();
  const { busy, failed, run } = useTask();
  useEffect(() => {
    let gone = false;
    ask<LinkFor>("POST", "links/check", { secret }).then(
      (one) => gone || setLink(one),
      (error: unknown) => gone || setLink(asFailed(error)),
    );
    return () => {
      gone = true;
    };
  }, [secret]);

  if (!link) return <p role="status">{words.asking}</p>;
  if (link instanceof Failed)
    return (
      <>
        <Trouble failed={link} />
        <NotNow />
      </>
    );
  const send = (given: object) =>
    run(async () => {
      const { me } = await ask<{ me: Me }>("POST", "links/use", {
        kind: link.kind,
        secret,
        ...given,
      });
      signedIn({ me });
      forget();
    });
  if (link.kind === "password")
    return (
      <>
        <h2>{words.reset.replace("{name}", link.username)}</h2>
        <p>{words.resetNote}</p>
        <Form onSend={(form) => void send(read(form, "password"))}>
          {/* So a password manager knows whose password it is. */}
          <input hidden readOnly autoComplete="username" value={link.username} />
          <NewPassword />
          <Trouble failed={failed} />
          <div className="actions">
            <button disabled={busy}>{words.savePassword}</button>
          </div>
        </Form>
        <NotNow />
      </>
    );
  return (
    <>
      <h2>{words.welcome.replace("{name}", link.name)}</h2>
      <p>{words.welcomeNote.replace("{role}", words[`role-${link.role}`])}</p>
      <Form onSend={(form) => void send(read(form, "name", "username", "password"))}>
        <Field
          label={words.shownName}
          name="name"
          autoComplete="name"
          maxLength={80}
          defaultValue={link.name}
          dir="auto"
        />
        <NewUsername />
        <NewPassword />
        <Trouble failed={failed} />
        <div className="actions">
          <button disabled={busy}>{words.create}</button>
        </div>
      </Form>
      <p className="small">{words.dataNote}</p>
      <NotNow />
    </>
  );
}

function NotNow() {
  const words = useAccountWords();
  return (
    <button type="button" className="quiet" onClick={forget}>
      {words.notNow}
    </button>
  );
}

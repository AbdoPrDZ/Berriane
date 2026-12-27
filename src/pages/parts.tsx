import {
  useCallback,
  useEffect,
  useId,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { mayManage, ROLES, type NewLink, type Role } from "../data/account.ts";
import { ask, asFailed, type Failed } from "../data/server.ts";
import { linkAddress, signedOut, useAccount, whoAmI } from "../store/account.ts";
import { useAllTexts, useTexts, useWords } from "../store/texts.ts";

export const useAccountWords = () => useAllTexts().account;

function understood(error: unknown): Failed {
  const failed = asFailed(error);
  if (failed !== error) console.warn(error);
  // The session ended in the meantime.
  if (failed.problem === "sign-in" && useAccount.getState().state === "in") signedOut();
  return failed;
}

/** What the server says to a question, and a way to ask it again. */
export function useAsked<Answer>(path: string) {
  const [found, setFound] = useState<Answer>();
  const [failed, setFailed] = useState<Failed>();
  const again = useCallback(() => {
    ask<Answer>("GET", path).then(setFound, (error: unknown) => setFailed(understood(error)));
  }, [path]);
  useEffect(again, [again]);
  return { found, failed, again };
}

/** Does one thing at a time, and remembers what went wrong. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Failed>();
  const run = async (task: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setFailed(undefined);
    try {
      await task();
    } catch (error) {
      setFailed(understood(error));
    } finally {
      setBusy(false);
    }
  };
  return { busy, failed, run };
}

export function Trouble({ failed }: { failed: Failed | undefined }) {
  const words = useAccountWords();
  return (
    <p className="trouble" role="alert">
      {failed && words[`trouble-${failed.problem}`].replace("{n}", String(failed.seconds))}
    </p>
  );
}

export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & ComponentProps<"input">) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} required aria-describedby={hint && `${id}-hint`} {...input} />
      {hint && <small id={`${id}-hint`}>{hint}</small>}
    </div>
  );
}

const forName = { autoCapitalize: "none", spellCheck: false, dir: "auto" } as const;

/** Also said by the server, which has the last word. */
export function NewUsername() {
  const words = useAccountWords();
  return (
    <Field
      label={words.username}
      hint={words.usernameHint}
      name="username"
      autoComplete="username"
      pattern="[A-Za-z0-9ء-غف-ي._\-]{3,30}"
      title={words.usernameHint}
      {...forName}
    />
  );
}
export function NewPassword() {
  const words = useAccountWords();
  return (
    <Field
      label={words.newPassword}
      hint={words.passwordHint}
      name="password"
      type="password"
      autoComplete="new-password"
      minLength={10}
      maxLength={200}
    />
  );
}
export function Username() {
  const words = useAccountWords();
  return (
    <Field
      label={words.username}
      name="username"
      autoComplete="username"
      maxLength={200}
      {...forName}
    />
  );
}

/** Reads the fields of a form by their names. */
export const read = (form: HTMLFormElement, ...names: string[]) => {
  const data = new FormData(form);
  return Object.fromEntries(names.map((name) => [name, data.get(name) as string]));
};

export function Form({
  children,
  onSend,
}: {
  children: ReactNode;
  onSend: (form: HTMLFormElement) => void;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSend(event.currentTarget);
      }}
    >
      {children}
    </form>
  );
}

/** Dates as they are written in Algeria, with the usual numbers. */
export function useDate() {
  const language = useTexts((spoken) => spoken.language!);
  const form = new Intl.DateTimeFormat(language === "en" ? "en-GB" : `${language}-DZ`, {
    dateStyle: "medium",
    numberingSystem: "latn",
  });
  return (date: string) => form.format(new Date(date));
}

/** A step that is hard to undo is asked for twice. */
export function Twice({
  first,
  note,
  sure,
  busy,
  onSure,
}: {
  first: string;
  note?: string;
  sure: string;
  busy: boolean;
  onSure: () => void;
}) {
  const words = useAccountWords();
  const [asks, setAsks] = useState(false);
  if (!asks)
    return (
      <button type="button" className="quiet" onClick={() => setAsks(true)}>
        {first}
      </button>
    );
  return (
    <div className="twice" role="group" aria-label={first}>
      {note && <p>{note}</p>}
      <div className="actions">
        <button type="button" autoFocus disabled={busy} onClick={onSure}>
          {sure}
        </button>
        <button type="button" className="quiet" onClick={() => setAsks(false)}>
          {words.cancel}
        </button>
      </div>
    </div>
  );
}

export function NotReached() {
  const { tryAgain } = useWords();
  const words = useAccountWords();
  return (
    <>
      <p role="alert">{words.off}</p>
      <div className="actions">
        <button type="button" onClick={() => void whoAmI()}>
          {tryAgain}
        </button>
      </div>
    </>
  );
}

export function YourData({ google }: { google: boolean }) {
  const words = useAccountWords();
  return (
    <>
      <h2>{words.data}</h2>
      <p className="small">
        {words.dataNote} {google && words.dataGoogle}
      </p>
    </>
  );
}

/** Only the roles that `by` may give. */
export function RoleField({ initial, by }: { initial: Role; by: Role }) {
  const words = useAccountWords();
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{words.role}</label>
      <select id={id} name="role" defaultValue={initial}>
        {ROLES.filter((role) => mayManage(by, role)).map((role) => (
          <option key={role} value={role}>
            {words[`role-${role}`]}
          </option>
        ))}
      </select>
    </div>
  );
}

/** A new link and for whom it is. */
export type Fresh = NewLink & { name: string };

export function FreshLink({ fresh }: { fresh: Fresh }) {
  const words = useAccountWords();
  const date = useDate();
  const [copied, setCopied] = useState(false);
  const address = linkAddress(fresh.secret);
  const note = words.linkNote.replace("{name}", fresh.name).replace("{date}", date(fresh.expires));
  return (
    <div className="fresh" role="group" aria-label={words.link}>
      <p role="status">{note}</p>
      <input
        readOnly
        dir="ltr"
        aria-label={words.link}
        value={address}
        onFocus={(event) => event.target.select()}
      />
      <div className="actions">
        <button
          type="button"
          onClick={() =>
            // Where the browser forbids it, the link can still be marked and copied by hand.
            void navigator.clipboard?.writeText(address).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {words.copy}
        </button>
        <span role="status">{copied && words.copied}</span>
      </div>
    </div>
  );
}

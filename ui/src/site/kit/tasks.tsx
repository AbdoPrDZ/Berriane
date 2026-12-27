// Asking the server, and saying what went wrong.

import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { ask, asFailed, type Failed } from "../../data/server.ts";
import { signedOut, useAccount } from "../../store/account.ts";
import { useAllTexts, useTexts, type Texts } from "../../store/texts.ts";
import { whileLoading } from "../router.tsx";
import { Field } from "./basics.tsx";
import { tell } from "./Toasts.tsx";

export const useAccountWords = () => useAllTexts().account;

export function understood(error: unknown): Failed {
  const failed = asFailed(error);
  if (failed !== error) console.warn(error);
  // The session ended in the meantime.
  if (failed.problem === "sign-in" && useAccount.getState().state === "in") signedOut();
  return failed;
}
export const saidOf = (failed: Failed, words: Texts["account"]) =>
  words[`trouble-${failed.problem}`].replace("{n}", String(failed.seconds));

/** What the server says to a question, and a way to ask it again. */
export function useAsked<Answer>(path: string) {
  const [found, setFound] = useState<{ path: string; answer: Answer }>();
  const [failed, setFailed] = useState<Failed>();
  const again = useCallback(
    () =>
      whileLoading(ask<Answer>("GET", path)).then(
        (answer) => {
          setFailed(undefined);
          setFound({ path, answer });
        },
        (error: unknown) => setFailed(understood(error)),
      ),
    [path],
  );
  useEffect(() => void again(), [again]);
  return { found: found?.path === path ? found.answer : undefined, failed, again };
}

/** Does one thing at a time, and remembers what went wrong. With `loud` a notice says it, where no form is beside it. */
export function useTask({ loud = false } = {}) {
  const words = useAccountWords();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<Failed>();
  const run = async (task: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setFailed(undefined);
    try {
      await whileLoading(task());
    } catch (error) {
      const known = understood(error);
      if (loud) tell(saidOf(known, words), "bad");
      else setFailed(known);
    } finally {
      setBusy(false);
    }
  };
  return { busy, failed, run };
}

/** What went wrong with a form. Screen readers say it as soon as it stands there. */
export function Trouble({
  failed,
  text,
}: {
  failed?: Failed | undefined;
  text?: string | undefined;
}) {
  const words = useAccountWords();
  const said = text ?? (failed && saidOf(failed, words));
  return (
    <div role="alert">
      {said && (
        <p className="my-3 animate-rise rounded-field border-s-4 border-alarm bg-alarm/8 px-4 py-2.5 font-semibold text-alarm">
          {said}
        </p>
      )}
    </div>
  );
}

/** Reads the fields of a form by their names. */
export const read = (form: HTMLFormElement, ...names: string[]) => {
  const data = new FormData(form);
  return Object.fromEntries(names.map((name) => [name, (data.get(name) as string | null) ?? ""]));
};
export const Form = ({
  onSend,
  ...rest
}: { onSend: (form: HTMLFormElement) => void } & Omit<ComponentProps<"form">, "onSubmit">) => (
  <form
    {...rest}
    onSubmit={(event) => {
      event.preventDefault();
      onSend(event.currentTarget);
    }}
  />
);

/** Dates as they are written in Algeria, with the usual numbers. */
export function useDate() {
  const language = useTexts((spoken) => spoken.language!);
  const form = new Intl.DateTimeFormat(language === "en" ? "en-GB" : `${language}-DZ`, {
    dateStyle: "medium",
    numberingSystem: "latn",
  });
  return (date: string) => form.format(new Date(date));
}

/** Copies a text and says so. Where the browser forbids it, the text can still be marked and copied by hand. */
export function useCopy() {
  const words = useAccountWords();
  return async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      tell(words.copied);
    } catch {
      tell(words.notCopied, "bad");
    }
  };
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

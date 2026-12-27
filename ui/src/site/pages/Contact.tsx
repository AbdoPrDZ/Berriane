import { useState } from "react";
import { ask } from "../../data/server.ts";
import { useAllTexts } from "../../store/texts.ts";
import {
  Actions,
  Button,
  ButtonLink,
  Card,
  Field,
  TextArea,
  TextLink,
  Trap,
} from "../kit/basics.tsx";
import { Form, read, Trouble, useTask } from "../kit/tasks.tsx";
import { Heading, Main } from "../Layout.tsx";
import { addressOf } from "../router.tsx";

export function Contact() {
  const { site, contribute } = useAllTexts();
  const { busy, failed, run } = useTask();
  const [done, setDone] = useState(false);
  return (
    <Main narrow>
      <Heading>{site.contact}</Heading>
      {done ? (
        <Card className="animate-rise text-center">
          <Tick />
          <p role="status" className="text-lg font-semibold">
            {site.thanks}
          </p>
          <Actions className="justify-center">
            <ButtonLink look="quiet" href={addressOf("")}>
              {site.home}
            </ButtonLink>
          </Actions>
        </Card>
      ) : (
        <Card>
          <p>{site.contactIntro}</p>
          <p className="mt-2">
            {site.contactPictures}{" "}
            <TextLink href={addressOf("contribute")}>{contribute.title}</TextLink>
          </p>
          <Form
            onSend={(form) =>
              void run(async () => {
                await ask("POST", "messages", read(form, "words", "reach", "website"));
                setDone(true);
              })
            }
          >
            <TextArea label={site.message} name="words" rows={6} required maxLength={3000} />
            <Field
              label={site.reach}
              hint={site.reachHint}
              name="reach"
              required={false}
              maxLength={200}
              dir="auto"
            />
            <Trap />
            <Trouble failed={failed} />
            <Actions>
              <Button type="submit" busy={busy}>
                {site.sendMessage}
              </Button>
            </Actions>
          </Form>
        </Card>
      )}
    </Main>
  );
}

/** It worked. */
export const Tick = () => (
  <svg viewBox="0 0 48 48" className="mx-auto mb-3 size-16 text-leaf" aria-hidden>
    <circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" strokeWidth="3" />
    <path
      d="M15 25l6.500 6.500L34 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.500"
      strokeLinecap="round"
      strokeLinejoin="round"
      pathLength={1}
      className="[stroke-dasharray:1] [stroke-dashoffset:0] transition-[stroke-dashoffset] duration-700 starting:[stroke-dashoffset:1]"
    />
  </svg>
);

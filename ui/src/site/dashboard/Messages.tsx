import { useState } from "react";
import { MESSAGES_AT_ONCE, type Message } from "../../data/public.ts";
import { ask } from "../../data/server.ts";
import { useAllTexts } from "../../store/texts.ts";
import { Actions, Badge, Bones, Button, Choice, Empty, Small } from "../kit/basics.tsx";
import { Trouble, useAccountWords, useAsked, useDate, useTask } from "../kit/tasks.tsx";
import { tell } from "../kit/Toasts.tsx";

/** What people wrote on the page "Contact". */
export function Messages() {
  const words = useAccountWords();
  const { contribute } = useAllTexts();
  const [done, setDone] = useState<"no" | "yes">("no");
  const [page, setPage] = useState(0);
  return (
    <>
      <Choice
        label={contribute.state}
        all={(["no", "yes"] as const).map((one) => [one, words[`messages-${one}`]] as const)}
        chosen={done}
        onChoose={(one) => {
          setDone(one);
          setPage(0);
        }}
      />
      <div className="grid grid-cols-1 gap-4">
        {Array.from({ length: page + 1 }, (_, i) => (
          <Some
            key={`${done} ${i}`}
            done={done}
            page={i}
            {...(i === page && { onMore: () => setPage(page + 1) })}
          />
        ))}
      </div>
    </>
  );
}

function Some({ done, page, onMore }: { done: string; page: number; onMore?: () => void }) {
  const words = useAccountWords();
  const { found, failed } = useAsked<{ messages: Message[]; total: number }>(
    `messages?done=${done}&page=${page}`,
  );
  if (!found)
    return failed ? <Trouble failed={failed} /> : <Bones label={words.asking} count={2} />;
  if (page === 0 && found.messages.length === 0) return <Empty>{words.noMessages}</Empty>;
  return (
    <>
      {found.messages.map((one) => (
        <One key={one.id} one={one} />
      ))}
      {onMore && found.total > (page + 1) * MESSAGES_AT_ONCE && (
        <Button look="quiet" className="justify-self-center" onClick={onMore}>
          {words.more}
        </Button>
      )}
    </>
  );
}

function One({ one }: { one: Message }) {
  const words = useAccountWords();
  const { contribute } = useAllTexts();
  const date = useDate();
  const { busy, run } = useTask({ loud: true });
  // It stays where it is until the page is opened again, so a slip is quickly put right.
  const [done, setDone] = useState(one.done);
  return (
    <article className="widget rounded-card bg-paper p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <Small>
          {date(one.created)} ·{" "}
          <bdi>
            {one.person ? contribute.by.replace("{name}", one.person) : contribute.byNobody}
          </bdi>
        </Small>
        {done && <Badge tone="good">{words["messages-yes"]}</Badge>}
      </div>
      <p className="mt-2 wrap-anywhere whitespace-pre-wrap" dir="auto">
        {one.words}
      </p>
      {one.reach && (
        <p className="mt-2 font-semibold">
          <bdi>{words.answerTo.replace("{reach}", one.reach)}</bdi>
        </p>
      )}
      <Actions>
        <Button
          look="quiet"
          busy={busy}
          onClick={() =>
            void run(async () => {
              await ask("PATCH", `messages/${one.id}`, { done: !done });
              setDone(!done);
              tell(words.saved);
            })
          }
        >
          {done ? words.markOpen : words.markDone}
        </Button>
      </Actions>
    </article>
  );
}

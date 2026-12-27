import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { create } from "zustand";
import { useAllTexts } from "../../store/texts.ts";
import { Actions, Button, classes } from "./basics.tsx";

const Closing = createContext<() => void>(() => {});
/** Closes the dialog that somebody is in, with its movement. */
export const useClose = () => useContext(Closing);

/** As long as in site.css. */
const LEAVES = 170;
const WIDE = { small: "sm:max-w-md", middle: "sm:max-w-xl", large: "sm:max-w-4xl" };

/**
 * A window over the page. It is there as long as it is rendered: `onClose` takes it away after its movement. The browser itself keeps
 * the keyboard inside, and gives it back afterwards. On a telephone it lies at the lower edge.
 */
export function Dialog({
  title,
  size = "middle",
  onClose,
  children,
}: {
  title: string;
  size?: keyof typeof WIDE;
  onClose: () => void;
  children: ReactNode;
}) {
  const { account } = useAllTexts();
  const page = useRef<HTMLDialogElement>(null);
  const [leaves, setLeaves] = useState(false);
  const id = useId();
  const over = useRef(onClose);
  useEffect(() => {
    over.current = onClose;
  });
  const close = useCallback(() => setLeaves(true), []);
  useEffect(() => {
    const dialog = page.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    if (!leaves) return;
    const wait = setTimeout(() => over.current(), LEAVES);
    return () => clearTimeout(wait);
  }, [leaves]);
  return (
    <dialog
      ref={page}
      aria-labelledby={id}
      data-closing={leaves || undefined}
      onCancel={(event) => {
        // The escape key. A file window inside it also says "cancel".
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        close();
      }}
      onPointerDown={(event) => event.target === event.currentTarget && close()}
      className={classes(
        "m-auto w-full max-w-none rounded-card bg-paper text-ink shadow-lift outline-none",
        "max-h-[88dvh] overflow-y-auto overscroll-contain max-sm:mb-0 max-sm:rounded-b-none",
        WIDE[size],
      )}
    >
      <div aria-hidden className="woven h-[31px]" />
      <div className="p-5 sm:p-7">
        <header className="mb-3 flex items-start justify-between gap-4">
          <h2 id={id} className="text-xl text-brick">
            {title}
          </h2>
          <button
            type="button"
            aria-label={account.close}
            onClick={close}
            className="-me-2 -mt-2 grid size-11 flex-none place-items-center rounded-full text-2xl leading-none transition hover:rotate-90 hover:bg-ink/8"
          >
            ×
          </button>
        </header>
        <Closing.Provider value={close}>{children}</Closing.Provider>
      </div>
    </dialog>
  );
}

interface Question {
  title: string;
  text?: string;
  /** What the button says that does it. */
  sure: string;
  danger?: boolean;
}
const useQuestion = create<{ asked: (Question & { answer: (yes: boolean) => void }) | undefined }>(
  () => ({ asked: undefined }),
);

/** Asks before something is done that is hard to undo. */
export const isSure = (question: Question) =>
  new Promise<boolean>((answer) => useQuestion.setState({ asked: { ...question, answer } }));

/** Stands once in the page and shows what `isSure` asks. */
export function Questions() {
  const { asked } = useQuestion();
  const said = useRef(false);
  if (!asked) return null;
  return (
    <Dialog
      title={asked.title}
      size="small"
      onClose={() => {
        useQuestion.setState({ asked: undefined });
        asked.answer(said.current);
        said.current = false;
      }}
    >
      {asked.text && <p>{asked.text}</p>}
      <Answers asked={asked} onYes={() => (said.current = true)} />
    </Dialog>
  );
}

function Answers({ asked, onYes }: { asked: Question; onYes: () => void }) {
  const { account } = useAllTexts();
  const close = useClose();
  return (
    <Actions className="justify-end">
      <Button look="quiet" autoFocus onClick={close}>
        {account.cancel}
      </Button>
      <Button
        look={asked.danger ? "danger" : "main"}
        onClick={() => {
          onYes();
          close();
        }}
      >
        {asked.sure}
      </Button>
    </Actions>
  );
}

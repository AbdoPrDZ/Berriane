// The pages that only tell: the guide, the questions, and what the project is.

import { useAllTexts } from "../../store/texts.ts";
import { Credits } from "../../ui/Credits.tsx";
import { Actions, ButtonLink, Card, Title } from "../kit/basics.tsx";
import { Heading, Main } from "../Layout.tsx";
import { addressOf } from "../router.tsx";

type Section = { title: string; text: string[] };
const Sections = ({ all }: { all: Section[] }) => (
  <div className="grid items-start gap-4 lg:grid-cols-2">
    {all.map(({ title, text }) => (
      <Card key={title}>
        <Title>{title}</Title>
        <div className="grid gap-2.5">
          {text.map((one) => (
            <p key={one}>{one}</p>
          ))}
        </div>
      </Card>
    ))}
  </div>
);

export function Guide() {
  const { guide, contribute, site } = useAllTexts();
  return (
    <Main>
      <Heading>{site.guide}</Heading>
      <Sections all={guide} />
      <Actions>
        <ButtonLink href={addressOf("contribute")}>{contribute.title}</ButtonLink>
        <ButtonLink look="quiet" href={addressOf("faq")}>
          {site.faq}
        </ButtonLink>
      </Actions>
    </Main>
  );
}

export function Faq() {
  const { faq, site } = useAllTexts();
  return (
    <Main>
      <Heading>{site.faq}</Heading>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {faq.map(({ title, text }) => (
          <details
            key={title}
            // Only one of them is open at a time.
            name="faq"
            className="widget group rounded-card bg-paper shadow-card transition open:shadow-lift"
          >
            <summary className="flex list-none items-center justify-between gap-4 rounded-card p-4 sm:px-6 [&::-webkit-details-marker]:hidden">
              <h2 className="text-lg">{title}</h2>
              <span
                aria-hidden
                className="text-2xl leading-none text-brick transition duration-300 ease-soft group-open:rotate-45"
              >
                +
              </span>
            </summary>
            <div className="animate-rise px-4 pb-5 sm:px-6">
              {text.map((one) => (
                <p key={one}>{one}</p>
              ))}
            </div>
          </details>
        ))}
      </div>
      <Actions>
        <ButtonLink look="quiet" href={addressOf("contact")}>
          {site.contact}
        </ButtonLink>
      </Actions>
    </Main>
  );
}

export function About() {
  const { about, site } = useAllTexts();
  return (
    <Main>
      <Heading>{site.about}</Heading>
      <Sections all={about} />
      <Card className="mt-4 [&_a]:text-indigo [&_a]:underline [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:text-brick [&_h2]:first:mt-0 [&_li]:my-3 [&_li>*]:block [&_li>*]:text-match-parent [&_a]:wrap-anywhere [&_a]:inline">
        <Credits titles="h2" />
      </Card>
    </Main>
  );
}

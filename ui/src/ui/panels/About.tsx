import { useAllTexts } from "../../store/texts.ts";
import { Credits } from "../Credits.tsx";
import { Title } from "./SidePanel.tsx";

/** What this town is made of, what nobody knows, and whose works are part of it. */
export function About() {
  const { ui, about } = useAllTexts();
  return (
    <>
      <Title>{ui.about}</Title>
      {about.map(({ title, text }) => (
        <div key={title}>
          <h3>{title}</h3>
          {text.map((one) => (
            <p key={one}>{one}</p>
          ))}
        </div>
      ))}
      <Credits titles="h3" />
    </>
  );
}

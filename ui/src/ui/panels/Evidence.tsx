import { PROOF_COLOURS, PROOFS } from "../../core/proof.ts";
import { usePage } from "../../store/page.ts";
import { useWords } from "../../store/texts.ts";
import { Title } from "./SidePanel.tsx";

const NAMES = {
  photographed: "evidencePhotographed",
  partly: "evidencePartly",
  plain: "evidencePlain",
  given: "evidenceGiven",
  outline: "evidenceOutline",
  rule: "evidenceRule",
} as const;

/** Says where the shapes come from, and colours the town with it. */
export function Evidence() {
  const words = useWords();
  const coloured = usePage((page) => page.coloured);
  return (
    <>
      <Title>{words.evidence}</Title>
      <p>{words.evidenceIntro}</p>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={coloured}
          onChange={() => usePage.setState({ coloured: !coloured })}
        />
        {words.colours}
      </label>
      <ul className="legend">
        {PROOFS.map((one) => (
          <li key={one}>
            <i style={{ background: PROOF_COLOURS[one] }} />
            {words[NAMES[one]]}
          </li>
        ))}
      </ul>
      <p>{words.evidenceRest}</p>
    </>
  );
}

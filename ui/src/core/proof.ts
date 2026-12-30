// Where the shape of a building comes from. The evidence view colours the town with it.

export const PROOFS = ["photographed", "partly", "plain", "given", "outline", "rule"] as const;
export type Proof = (typeof PROOFS)[number];

/** As on the screen. Blue to yellow also differs for people who see few colours. */
export const PROOF_COLOURS: Record<Proof, string> = {
  photographed: "#1f5f8b",
  partly: "#35a79c",
  plain: "#d1495b",
  given: "#8a63b8",
  outline: "#e8dcc4",
  rule: "#e3a72f",
};

/** Beside the number of a surface there is room for this number: 0 is nothing that is asked about. */
export const proofNumber = (proof: Proof | undefined) => (proof ? PROOFS.indexOf(proof) + 1 : 0);

export const proofOfLook = (look: "photographed" | "partly" | "unknown"): Proof =>
  look === "unknown" ? "plain" : look;
export const proofOfHouse = ({ sure }: { sure: boolean }): Proof => (sure ? "outline" : "rule");

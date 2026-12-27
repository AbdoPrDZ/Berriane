import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";
import { z } from "zod";
import { personName } from "../ui/src/data/account.ts";
import { Refused } from "./refusal.ts";

const KEYS =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

export interface GooglePerson {
  id: string;
  email: string;
  name: string;
}

const claims = z.object({
  sub: z.string().min(1),
  email: z.email().max(320),
  email_verified: z.literal(true),
  name: z.string().optional(),
  firebase: z.object({
    sign_in_provider: z.literal("google.com"),
    identities: z.object({ "google.com": z.array(z.string().min(1).max(255)).min(1) }),
  }),
});

const broken = [errors.JWKSTimeout, errors.JWKSInvalid];

/** Reads who somebody is from the proof that Firebase gave to their browser. */
export function googleReader(
  project: string,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL(KEYS)),
) {
  return async (proof: string): Promise<GooglePerson> => {
    if (!project) throw new Refused("google");
    const { payload } = await jwtVerify(proof, keys, {
      algorithms: ["RS256"],
      issuer: `https://securetoken.google.com/${project}`,
      audience: project,
      requiredClaims: ["exp", "iat", "sub"],
    }).catch((error: unknown) => {
      const wrong =
        error instanceof errors.JOSEError &&
        error.code !== "ERR_JOSE_GENERIC" &&
        !broken.some((kind) => error instanceof kind);
      // Otherwise the keys of Google could not be loaded, and the proof may be right.
      throw new Refused(wrong ? "sign-in" : "google");
    });
    const { data } = claims.safeParse(payload);
    if (!data) throw new Refused("sign-in");
    const email = data.email.toLowerCase();
    const names = [data.name?.slice(0, 80), email.split("@")[0]!.slice(0, 80)];
    return {
      id: data.firebase.identities["google.com"][0]!,
      email,
      name: names.map((one) => personName.safeParse(one).data).find(Boolean) ?? "?",
    };
  };
}
export type GoogleReader = ReturnType<typeof googleReader>;

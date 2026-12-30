import type { Refusal, Trouble } from "../ui/src/data/account.ts";

const STATUS: Record<Trouble, number> = {
  invalid: 400,
  "sign-in": 401,
  archived: 403,
  forbidden: 403,
  foreign: 403,
  missing: 404,
  link: 410,
  taken: 409,
  weak: 400,
  "last-super-admin": 409,
  wait: 429,
  file: 400,
  large: 413,
  position: 422,
  full: 507,
  changed: 409,
  occupied: 409,
  landmark: 409,
  heavy: 409,
  google: 503,
  failed: 500,
};

/** An answer that is not what the person wanted. Everything else that is thrown is a fault of the server. */
export class Refused extends Error {
  readonly answer: Refusal;
  readonly status: number;
  constructor(error: Trouble, more: Omit<Refusal, "error"> = {}) {
    super(error);
    this.answer = { error, ...more };
    this.status = STATUS[error];
  }
}

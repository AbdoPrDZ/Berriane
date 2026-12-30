# Blueprint: Backend, database and accounts

Status: **decided, in progress** (see the [progress file](../plans.progress/COMMUNITY_BACKEND.progress.md)).
Rewritten from a part of the owner's draft on community contributions (2026-12-26).
Builds on [`BERRIANE.md`](BERRIANE.md). Code always wins over this document.

## Goal

Anybody can make an account with Google. Somebody without Google gets a link from an administrator, and chooses a user name and a password.
Administrators see who has an account, invite, change roles and archive accounts.

This is the ground for contributions from the community. Those get their own blueprint. Anybody will be able to contribute, also without an
account. An account adds one thing: its owner sees the status and the progress of what they sent.

## Why

- Many questions about the town can only be answered by people from Berriane. They are listed in [`BERRIANE.next.md`](BERRIANE.next.md).
- The page has no server today, so there is no place to send contributions to, and none for accounts.
- Whoever wants to follow a contribution needs an account. Whoever reviews contributions needs one with more rights.

## What exists today

- One page made of files, built by Vite. `docker/nginx.conf` serves it, and `docker-compose.yml` opens it only to this computer.
- No server program, no database, no accounts. `ui/src/store/settings.ts` keeps settings in the browser.
- Node runs the TypeScript files in `scripts/` without a compiler. Zod checks all data files.
- The page also works in a subfolder of a web server, because its addresses are relative.

## Decided

User decisions, 2026-12-26:

1. **The project gets a backend now.** This replaces "No server is needed" and "accounts" under "Out of scope" in `BERRIANE.md`.
2. **PostgreSQL is the database.**
3. **Anybody can sign up with Google, through Firebase Authentication.** No invitation is needed. **Changed the same day (user decision):**
   at first Google accounts were by invitation too.
4. **There are local accounts too, only through an invitation link.** Only an administrator can invite. Nobody can sign up locally without a
   link. **Changed the same day (user decision):** at first there were no local accounts.
5. **The project does not send emails**, also not to verify an address.
6. **It costs nothing.** The project is voluntary and charitable. No paid service, plan or library.
7. **People can contribute without an account.** They cannot see the status or the progress of their contribution. For that they need an
   account.
8. **It is built on the owner's computer first, and put on the owner's VPS afterwards.**
9. **There are four roles**: administrator, auditor, developer, contributor. See "Roles".
10. **The packages `fastify`, `postgres`, `jose` and `firebase` may be added.**
11. **Accounts are never deleted, only archived. Their data is kept.**
12. **Signing in and the dashboard are pages of their own**, apart from the page of the town. (Added later the same day.)
13. **There is a fifth role, the super administrator, and there is always at least one.** When the server starts and there is none, it makes one from
    `SUPER_ADMIN_USERNAME` and `SUPER_ADMIN_PASSWORD`. Without these it does not start. (Added 2026-12-27.)

Choices made while designing (changeable without asking):

- **Firebase only proves who somebody is.** People and roles are in PostgreSQL. No other Firebase product is used, also not its analytics.
- **Local accounts do not use Firebase.** Firebase wants an email address for them, and we could not verify it. A user name is enough.
- **Both kinds of account get the same session from our server**, so everything after the sign-in is written once.
- **The town never waits for the backend.** If the server or Firebase is down, the page works as today, without signing in.
- **The server is written in TypeScript and lives in this repository**, in `server/`. It shares its Zod schemas with the page.
- **The server checks the proof of Firebase itself**, with the public keys of Google. So no secret key of Firebase has to be kept.
- **Archiving is also the way to block somebody.** An archived person cannot sign in. Only an administrator can bring the account back, also
  when its owner archived it.
- **A person has one role.** An administrator may do everything the others may.
- **Only super administrators can give this role, and change or archive the accounts that have it, or make links for their passwords.** Otherwise an
  administrator could take over the highest role. Administrators can still invite and change other administrators.
- **The settings never change an account that exists.** They are only used while there is no super administrator. If the user name is taken, the
  server stops and says so.
- **A Google account is known by the id that Google gives it**, not by the one of Firebase. It stays the same if the Firebase project is replaced.
- **SQL files instead of an ORM.** There are four small tables.
- **There are three pages: the town, `/account/` and `/dashboard/`.** Each loads only what it needs. The town only has a link, so its first
  picture does not get heavier. Vite builds all three, without another package.

## The two kinds of account

| | Google | Local |
|---|---|---|
| Who can make one | Anybody | Whoever has an invitation link |
| Signs in with | The Google window | User name and password |
| Role at the start | Always `contributor` | The one in the invitation |
| Forgot the password | Google helps | An administrator makes a new link |

One person can have both, but they are two accounts. They are not joined in this version.

### Google

1. The person presses "Continue with Google". Firebase gives the page a proof.
2. The page sends it to our server. The server checks it, and makes the account if it is new.
3. The server starts a session. The page signs out of Firebase, because it is not needed any more.

### Invitation link

1. An administrator chooses a role and writes a name, to know later whom the link was for. The page shows the link once, to copy.
2. The administrator sends it by telephone or in any chat.
3. The person opens it, and chooses a user name and a password.
4. The link works once, for 7 days. An administrator can take it back before.

A forgotten password uses the same kind of link. It ends all sessions of that person.

**The first super administrator** is made by the server at its start, see decision 13. When none can sign in any more, for example after a forgotten
password, `npm run invite -- --super-admin` on the server prints an invitation link.

## Roles

| Role | May now | Later, with the contributions |
|---|---|---|
| Visitor, without an account | Explore the town | Send contributions, without seeing what becomes of them |
| `contributor` | See, change and archive their own account | Send contributions, and follow their status and progress |
| `auditor` | The same | Check what was sent, say whether it is valid, and sort it. Put models of ordinary buildings into the town |
| `developer` | The same | Build accepted contributions into the project, and record how far this is |
| `admin` | Also invite, change roles, archive and bring back accounts, and make links for forgotten passwords | Everything |
| `super-admin` | The same as `admin`, and the only one who gives this role and changes accounts that have it | Everything |

The last super administrator cannot be archived or get another role. Whoever gets a lower role or is archived loses the links they made and that nobody
has used.

## Data and interfaces

### Parts

```text
browser  --  nginx  --  /            the files of the page, as today
                    --  /api/        server (Node)  --  PostgreSQL
browser  --  Firebase                Google sign-in, gives a proof for our server
```

Only nginx can be reached from outside. PostgreSQL has no open port.

### Tables

`people`

| Field | Holds |
|---|---|
| `id` | UUID |
| `name` | Name to show, up to 80 letters. The person can change it |
| `role` | `contributor`, `auditor`, `developer`, `admin` or `super-admin` |
| `archived_at` | Empty while the account is in use |
| `google_id`, `email` | Only for Google accounts. Only the person and administrators see the address |
| `username`, `password` | Only for local accounts. The user name is unique, without a difference between large and small letters. The password is kept as a scrypt hash with its own salt |
| `created_at` | When the account was made |

The database itself makes sure that an account is of exactly one kind.

`links`: invitations and links for a new password: hash of the secret, kind, name and role or person, who made it, until when it works, when it was
used.

`sessions`: hash of the secret, person, until when it works.

`faces`: the picture beside a name, a small square. `people.face` names it. Another picture gets another id, and the old one is deleted.

`events`: what administrators did: who, what, to whom, when. Holds ids, no names or addresses.

Links and sessions are kept only as hashes, so nobody can sign in with a stolen copy of the database. The picture of the Google account and
IP addresses are not stored in the database.

### Routes

What is for `admin` is for `super-admin` too.

| Route | Who | Does |
|---|---|---|
| `GET /api/health` | All | Says whether server and database work |
| `GET /api/session` | All | Says who is signed in, if anybody, and gives the page the public settings of Firebase |
| `POST /api/session/google` | All | Checks the proof, makes the account if needed, starts a session |
| `POST /api/session/local` | All | Checks user name and password, starts a session |
| `DELETE /api/session` | Account | Signs out |
| `POST /api/links/check` | Whoever has a link | Says whether the link works, and for what |
| `POST /api/links/use` | Whoever has a link | Makes the local account, or sets the new password |
| `GET`, `PATCH /api/me` | Account | Shows the own account, changes its name |
| `POST /api/me/archive` | Account | Archives the own account |
| `GET /api/overview` | `admin` | Counts accounts and open links, and tells the last 15 events |
| `GET /api/people` | `admin` | Finds accounts, 50 at a time |
| `POST /api/me/face`, `DELETE /api/me/face` | Signed in | Another picture beside the name, or none |
| `GET /api/faces/:id` | Its owner, `admin`, and everybody if the person is named on the home page | The picture |
| `DELETE /api/people/:id/face` | `admin` | Takes away a picture that should not be there |
| `PATCH /api/people/:id` | `admin` | Changes the role, archives, or brings back |
| `GET`, `POST /api/links`, `DELETE /api/links/:id` | `admin` | Lists open links, makes one, or takes it back |

### Security

- **Proof of Firebase**: signature with the public keys of Google, algorithm RS256, `iss`, `aud` and `exp` for our Firebase project, sign-in with
  `google.com`, and `email_verified`. Everything else that the browser says about a person is ignored.
- **Session**: a random secret in a cookie with `HttpOnly`, `Secure` and `SameSite=Lax`. It works for 30 days. The server looks up the person at each
  request, so archiving works at once.
- **Foreign pages** cannot act for a person: each request that changes something must come from our own address (`Origin`) and be JSON.
- **Passwords**: at least 10 letters, no other rules. The most common ones are refused. After several wrong tries, the server waits longer and
  longer for this user name and for this IP address. The answer never says whether a user name exists.
- **The secret of a link** stands behind the `#` of the address. Browsers do not send that part, so it is in no server log.
- **nginx** limits how many requests one address can send to `/api/`.

### Settings

`.env.local` for work on this computer and `.env.docker` for Docker, both never in Git: the parts of the connection to the database, address of the
site, id and web key of the Firebase project, name and password of the first super administrator. `.env.local.example` and `.env.docker.example` name them. There is no `.env`: docker compose would read it by itself. The
web key is public by design. The server gives it to the page, so the same build works on every computer.

### The pages

- The town has a link "Account" beside "About".
- `/account/`: "Continue with Google", and below it user name and password. It says that local accounts need an invitation. Invitation links
  open here too. Whoever is signed in goes on to the dashboard.
- `/dashboard/`: overview, own account, and for administrators people and invitations. The overview says what the role is for, and shows
  administrators how many accounts and links there are and what happened last. Whoever is not signed in is sent to `/account/`.
- Arabic, French and English, usable with the keyboard, like everything else.

### New packages

All are free and open source. Passwords need none: scrypt is part of Node.

| Package | Where | For |
|---|---|---|
| `fastify` | Server | Routes, limits for size and time |
| `postgres` | Server | Talks to PostgreSQL. Values never become part of the SQL text |
| `jose` | Server | Checks the proof of Firebase |
| `firebase` | Page, loaded when needed | The Google window |

### Running it

- `docker compose --env-file .env.docker up -d --build` starts nginx, the server, PostgreSQL and the daily copies. The data is in a volume.
- Changes of the tables are numbered SQL files in `server/migrations/`. The server applies them when it starts.
- A script saves the database every night and keeps the last 14 copies. Bringing back a copy is tried once before publishing.

## Risks

| Risk | Mitigation |
|---|---|
| Somebody reaches what they may not | The server decides, never the page. Tests for each route with each role, and with false, old and foreign proofs |
| Many false Google accounts | An account alone can do almost nothing. Archiving, and limits for each IP address |
| Somebody else opens an invitation link first | It works once and for 7 days, and can be taken back. The administrator sees the new account, and can archive it. Links for administrators are sent with special care |
| Passwords are guessed or stolen | Slow hash, waiting after wrong tries, no weak passwords |
| An archived person comes back with another Google account | Cannot be prevented. Contributions are reviewed anyway |
| Firebase changes its free plan | Local accounts still work. The free plan without a credit card is checked again when the project is made, and no card is entered |
| The database is lost | Copies every night, one of them on another computer |
| The computer of the site is attacked | Only nginx is open. Server and database run without administrator rights. Little personal data is stored |
| Laws on personal data, also because Google is abroad | Little data, and a short text on privacy that says accounts are archived and not erased. Laws often give people a right to have their data erased, so somebody with knowledge of Algerian law should look at decision 11 before publishing |
| The backend slows down the town | Nothing of it is loaded before "Sign in". `npm run measure` is repeated |

## Alternatives considered

- **Local accounts for everybody**: without verified addresses, robots could make thousands. Decided against by the owner.
- **Local accounts inside Firebase**: need an email address that nobody has verified, and a second place for passwords.
- **The proof of Firebase with each request, without our own session**: works only for Google accounts.
- **Firestore instead of PostgreSQL**: no server to care for, but rules for places and reviews are harder, and the project would depend on Google.
- **`firebase-admin` on the server**: needs a secret key, and brings much that is not used.

## What this means for contributions

For the next blueprint, because of decision 7:

- A contribution can have no person. The table must allow that from the start.
- Anybody can send, so spam is likely. Limits for each address, a hidden field for robots, and a limit for all open contributions are needed.
  All of these are free. Nothing is shown to the public before a review.
- The reviewer cannot ask back. The form can offer an optional telephone number or address, and says what it is used for.
- The form says before sending that the status cannot be seen without an account, and offers "Continue with Google".

## Out of scope

- Contributions, photographs, review and notifications. They get their own blueprint.
- Emails of any kind.
- Public profiles, and joining a Google and a local account.
- Publishing the site on the internet. The open points of `BERRIANE.md` come first.

## Open questions

None. Answered 2026-12-26: where it runs, roles, packages, deleted accounts. See decisions 8 to 11.

## Success criteria

- Anybody can make an account with Google, in each of the three languages, on a computer and on a telephone.
- A local account can only be made with a link. A used, old or taken back link does nothing.
- An administrator can help somebody who forgot the password, without an email.
- An archived person has no access from the next request on, and their data is still there.
- Nobody but an administrator can reach a route for administrators.
- With the server stopped, the town works as before.
- The first picture needs no more download than today, and the limits of `npm run measure` hold.
- A copy of the database can be brought back.
- No service with costs is used, and no credit card is stored anywhere.

# Berriane · بريان

A 3D reconstruction of the real town of Berriane, in Ghardaïa Province, Algeria, for the browser.

The town can be seen from above, flown over and visited street by street with a small drone, in four kinds of light. Its landmarks can be found and read about in
Arabic, French and English. The page says what is documented and what is an approximation: the streets, the landmarks and most houses
stand where they really are, but the look of ordinary houses follows rules taken from photographs. It is a reconstruction, not a copy.

What exists and what is still open stands in
[`.agents/plans.progress/BERRIANE.progress.md`](.agents/plans.progress/BERRIANE.progress.md).

## Run it

Needs Node.js 22.18 or newer, and a browser with WebGL 2. Nothing else has to be downloaded: the town is in `ui/public/assets/`.

```sh
npm ci
npm run dev
```

The finished page: `npm run build`, then `npm run preview`. The folder `dist/` belongs at the top of a web server that
gives `ui/index.html` for every address it does not know, like `docker/nginx.conf`: the site is one application, and the town is a second one.

`/` is the home page, and `/town/` the town. Beside them stand `/contribute/`, `/guide/`, `/faq/`, `/about/`, `/contact/`, `/account/` and
`/dashboard/`. After the look of the town has changed, `node scripts/hero.ts` takes the picture of the home page anew.
`node scripts/zarbiya.ts` weaves the pattern behind the pages.

The first visit begins with a flight over the town. Any key ends it, and "Places" plays it again. An address can name a view, for example
`#orbit=70,-137,135,13,60` (place, direction, tilt and distance) or `#fly=-85,-76,97,-3`, and a light: `?light=sunset`.

## Work on the accounts

Signing in, the dashboard, contributing, messages and the numbers on the home page need the server and its database. The town only gets published models from it, and works without them. With Docker for the
database, and `.env.local` made from `.env.local.example`:

```sh
npm run db
npm run server
```

At its first start the server makes a super administrator from `SUPER_ADMIN_USERNAME` and `SUPER_ADMIN_PASSWORD`. When there is none and
these are missing, it stops and says so. If no super administrator can sign in any more, `npm run invite -- --super-admin` prints a link for
a new one. `npm run dev` leads `/api/` to this server. `npm run test:server` and the tests of
the accounts in `npm run test:e2e` need `npm run db` too.

## Run it with Docker

Needs only Docker, not Node.js.

```sh
cp .env.docker.example .env.docker    # then write DB_PASSWORD and SUPER_ADMIN_*
docker compose --env-file .env.docker up -d --build
```

`--env-file .env.docker` belongs to every command. The first start makes the super administrator, who signs in at `/account/`. After that the
password can be removed from the file. If the server does not start, `docker compose --env-file .env.docker logs server` says why. When no
super administrator can sign in any more, `docker compose --env-file .env.docker exec server node server/invite.ts --super-admin` prints a
link for a new one.

The page is then at http://localhost:8090, only on this computer. Another port: `WEB_PUBLISHED_PORT` and `SITE` in `.env.docker`.
`docker compose --env-file .env.docker down` stops it. After a change in the project, run the `up` command again.

| Part       | Does                                                                                                       |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| `web`      | nginx with the finished pages (`docker/nginx.conf`). Leads `/api/` to the server. The only one with a port |
| `server`   | Accounts and contributions (`server/`)                                                                     |
| `postgres` | The database. Its data is in a volume and survives `down`, but not `down -v`                               |
| `backup`   | A copy of the database every day in `backups/`, the last 14 are kept. Keep some on another computer, too   |

The town also works while the other three are stopped. To bring back a copy, which replaces all accounts there are now:

```sh
docker compose --env-file .env.docker stop server
docker compose --env-file .env.docker exec -T postgres pg_restore -U berriane -d berriane --clean --if-exists --single-transaction < backups/berriane-2026-12-26.dump
docker compose --env-file .env.docker start server
```

(PowerShell has no `<` for this. Use Git Bash there.)

The image of `web` builds the pages and checks their sources, then holds only the finished files and a small web server. `.dockerignore`
names what may go into the build, so nothing from `assets/download/` can get in.

### On a server, with HTTPS

The site runs like this at https://berriane.duckdns.org, on Ubuntu. nginx of the machine itself holds the certificate and leads to `web`.

1. The same steps as above, with `SITE=https://berriane.duckdns.org` in `.env.docker`, and passwords of its own. `chmod 600 .env.docker`.
2. A site for nginx, for example `/etc/nginx/sites-available/berriane`, linked in `sites-enabled`:

   ```nginx
   server {
     listen 80;
     server_name berriane.duckdns.org;
     location / {
       proxy_pass http://127.0.0.1:8090;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $remote_addr;
     }
     # Photographs and 3D models. Without this line nginx takes no more than 1 MB.
     client_max_body_size 12m;
   }
   ```

   Without `X-Forwarded-For` all visitors count as one, and wait together after wrong passwords.

3. `sudo nginx -t && sudo systemctl reload nginx`, then `sudo certbot --nginx -d berriane.duckdns.org`. Certbot adds HTTPS and renews the
   certificate by itself. It is free.
4. In Firebase, under Authentication, Settings, Authorized domains: add `berriane.duckdns.org`.
5. Only the ports 22, 80 and 443 have to be open.

A new version: `git pull`, then the `up` command again. The tables are brought up to date at the start. Read the notes under [Changelog](#changelog) first.

The daily copy in `backups/` holds the database, but not the photographs and models. This takes them out of their volume, too:

```sh
docker compose --env-file .env.docker cp server:/files backups/files
```

Copy `backups/` to another computer from time to time. It holds personal data, so keep it private. To bring the files back:
`docker compose --env-file .env.docker cp backups/files/. server:/files`, then
`docker compose --env-file .env.docker exec -u root server chown -R node:node /files`.

## Move around

| Keys                  | Does                                                            |
| --------------------- | --------------------------------------------------------------- |
| Drag, scroll          | Overview: turn, come nearer                                     |
| Click the picture     | Flying: the view follows the mouse. Escape gives the mouse back |
| W A S D or the arrows | Fly with the drone                                              |
| Shift                 | Hold it to go faster. Press it twice for the turbo (34 m/s)     |
| Space and C           | Up and down, also E and Q                                       |
| V, scroll             | Through the camera of the drone or from behind; how far behind  |
| Escape                | Back to the overview                                            |
| / and I               | Search; read about the landmark that is near                    |

## Check it

| Command                                     | Does                                                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `npm run typecheck`, `lint`, `format:check` | Types, rules and layout of the code                                                                       |
| `npm test`                                  | Tests of the calculations and checks                                                                      |
| `npm run test:server`                       | Tests of the accounts with a real database. Needs `npm run db`                                            |
| `npm run test:e2e`                          | Tests of the finished page in a real browser. Needs a build, and once `npx playwright install chromium`   |
| `npm run test:firefox`                      | The same in Firefox. Needs once `npx playwright install firefox`                                          |
| `npm run geo`                               | Makes the ground and the streets from the collected maps. Needs `assets/download/`                        |
| `npm run given`                             | Brings the models that people gave (`data/given.json`) into the town. Needs no downloads                  |
| `npm run facts`                             | Makes only the landmarks and texts of the page from `data/`. Needs no downloads                           |
| `npm run assets`                            | Makes the pictures of the surfaces, the photographs and the letters. Needs `assets/download/`             |
| `npm run photos`                            | Finds the camera of the photographs in `data/photos.json` and measures with them                          |
| `npm run check:data`                        | Checks the hand-written data: form, ids, sources, places                                                  |
| `npm run check:sources`                     | Finds published files that may not be published, or that have no known source. Every build runs it too    |
| `npm run measure`                           | What a picture costs the graphics card, compared with the limits. Needs a build, and nothing else running |
| `npm run measure route`, `flight`, `high`   | Only the way through the town, only the opening flight, or the way on the quality level "high"            |
| `npm run measure given`                     | The way through a town in which hundreds of published models stand                                        |

The development server also has three pages for the work on the town: `/dev/map` (streets, plots and landmarks from above), `/dev/compare`
(a photograph over the model) and `/dev/landmark` (one landmark alone).

## How the town gets into the browser

```text
assets/download/   maps, photographs, surfaces          not in Git
data/              what people wrote and measured       in Git
      |  npm run geo, facts, assets                     on a computer, only after a change
      v
ui/public/assets/     the finished files, 6 MB             in Git
      |  loaded by the page
      v
workers            turn plots, rules and landmark modules into shapes, and work out the light
      v
the graphics card
```

Most changes need no download. Names, texts, history and confidence of a landmark: change `data/`, then `npm run facts`. The shape of a
landmark or the look of houses: change the code, and the page shows it at once. Streets, plots, the grove, or the ground a landmark
stands on: change `data/`, then `npm run geo`. A model that somebody gave: `data/given/`, then `npm run given`.

`npm run geo` needs four files in `assets/download/`:

| File                                        | Where to get it                                                                                                                                                                                                                                      |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `maps/osm_berriane_2026-12-23.json`         | The answer of [Overpass](https://overpass-api.de/) to `scripts/geo/osm.overpassql`. A newer answer has other streets, so the corrections in `data/` have to be checked again                                                                         |
| `maps/ms_building_footprints_berriane.json` | [Microsoft's building outlines](https://github.com/microsoft/GlobalMLBuildingFootprints), Algeria, quadkey 122002321, 2026-02-03. Only the lines between 32.795 and 32.860 N and 3.730 and 3.805 E, in their order, as one JSON list                 |
| `terrain/Copernicus_DSM_GLO30_N32_E003.tif` | [Copernicus heights](https://registry.opendata.aws/copernicus-dem/), the 30 m tile `N32_00_E003_00`                                                                                                                                                  |
| `satellite/sentinel2_cloudless_2016.jpg`    | [Sentinel-2 cloudless 2016](https://s2maps.eu), [this part](https://tiles.maps.eox.at/wms?service=WMS&version=1.1.1&request=GetMap&layers=s2cloudless&srs=EPSG:4326&bbox=3.730,32.795,3.805,32.860&width=1400&height=1440&format=image/jpeg&styles=) |

`npm run assets` needs the surfaces, photographs and letters that [`data/assets.json`](data/assets.json) names, each with its source.

## Where things are

| Folder             | Holds                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------ |
| `ui/src/`          | The town, and in `ui/src/site/` all other pages                                                        |
| `server/`          | The server for accounts and contributions, its tables in `server/migrations/`                          |
| `docker/`          | nginx, the daily copies, and the database for development                                              |
| `scripts/`         | Checks, and the preparation of the town's data                                                         |
| `data/`            | The landmark database, the texts in three languages, and source and licence of every published file    |
| `ui/public/`       | What the browser loads as it is                                                                        |
| `assets/download/` | Collected photographs, maps and documents. Not in Git, because many may be looked at but not published |

After a change in `assets/download/` or its `INDEX.md`, run `npm run check:sources -- --update`.

## Changelog

Newest first. A note says what to do before a new version runs on a server.

### 2026-12-30, third version

- An auditor can put the model of an ordinary building into the town without a developer: in the dashboard, "Look at it in the town, and publish". They see it
  between its neighbours first. "Take it out of the town" brings the ordinary house back. Landmarks still need a developer.
- Such a building has the mark "Contributed model, not verified" and the name to thank. A model may have at most 10,000 triangles for this.
- The project has new names: آت برقان in Arabic, At Bergane in French, At Bergan in English.

**Migration note:** `server/migrations/009-published.sql` adds the table `published`. The server runs it by itself at its next start, once. Nothing new has to
be set in `.env.docker`. nginx in Docker has a new rule for the models, so `web` and `server` both have to be built anew. The commands do both. The daily copy
holds the published models. Make a copy of the database first:

```sh
docker compose --env-file .env.docker exec -T postgres pg_dump -U berriane -d berriane --format=custom > backups/before-009.dump
git pull
docker compose --env-file .env.docker up -d --build
```

### 2026-12-30, second version

- People can add a picture of themselves under "My account". It stands beside their name. They and the administrators see it, and everybody does when the
  name is shown on the home page. Administrators can remove a picture under "People".
- There are two ways to move: "Overview" and "Fly". "Fly" is the drone. The old "Walk" button and the free camera are gone. Links with `#walk=` still work.
- The first building that somebody gave stands in the town: the house with the painted shops at x -123.7, z 93. "How sure?" shows it in a colour of its own,
  because nobody has compared it with photographs yet.

**Migration note:** `server/migrations/008-faces.sql` adds the table `faces` and the column `face` to the table `people`. The server runs it by
itself at its next start, once. The pictures are in the database, so the daily copy holds them. Nothing new has to be set in `.env.docker`.
nginx in Docker lets the pictures through, and the given building is a file of the page, so `web` has to be built anew, too. The commands do both.
Whoever comes from a version before 007 gets both migrations at once. Make a copy of the database first:

```sh
docker compose --env-file .env.docker exec -T postgres pg_dump -U berriane -d berriane --format=custom > backups/before-008.dump
git pull
docker compose --env-file .env.docker up -d --build
```

### 2026-12-30

- One contribution can cover 2 to 6 buildings that share walls. They get one request for the AI and one model together.
- The visitor moves like a drone: it hovers, glides, leans into turns, goes up and down, and has three speeds. It no longer jumps.
- A button that was clicked no longer keeps the space bar and the arrows for itself.

**Migration note:** `server/migrations/007-buildings.sql` adds the column `buildings` to the table `contributions`. The server runs it by itself
at its next start, once. Contributions that are there already stay as they are, with an empty list. Nothing new has to be set in
`.env.docker`. Make a copy of the database first:

```sh
docker compose --env-file .env.docker exec -T postgres pg_dump -U berriane -d berriane --format=custom > backups/before-007.dump
git pull
docker compose --env-file .env.docker up -d --build
```

## Whose work is in it

- The town data comes from OpenStreetMap contributors and Microsoft and stays under the
  [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). This also holds for the files made from it in `ui/public/assets/`.
- Heights: Copernicus. Colours of the land: Sentinel-2 cloudless by EOX. Surfaces: ambientCG and Poly Haven. Letters: IBM Plex Sans Arabic
  and Reem Kufi. Photographs: their makers on Wikimedia Commons. The drone of the visitor: made by the owner for
  [Pr's Land](https://github.com/AbdoPrDZ/Portfolio).
- The complete list, with authors, sources and licences, is [`data/assets.json`](data/assets.json). The page shows it under "About".
- Many photographs were only looked at and measured, most of all those of OPVM and atmzab.net, and the aerial view of Esri. They are not in
  the page, and `npm run check:sources` makes sure of it.
- The code is under the [GNU Affero General Public License, version 3](LICENSE) (AGPL-3.0). Everybody may use, change and share it. Whoever changes
  it and lets others use it, also as a website, has to give them the changed code under the same licence. It holds for the code only: maps, photographs,
  letters and surfaces keep the licences named above.

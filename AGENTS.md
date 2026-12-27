# Berriane: Agent Instructions

A 3D reconstruction of the real town of Berriane (بريان), Ghardaïa Province, Algeria, for the browser. It must be beautiful, and it
must be honest about what is documented and what is an approximation.

## Where to look

| Place | Holds | Read it |
|---|---|---|
| [`README.md`](README.md) | How to run and check the project, and its folders | Before working on the code |
| [`.agents/context/README.md`](.agents/context/README.md) | How the code works, traps, and steps for work that comes again | Before changing the code or the data |
| [`PROMPT.md`](PROMPT.md) | The owner's brief | Once, before the first work |
| [`.agents/blueprints/BERRIANE.md`](.agents/blueprints/BERRIANE.md) | The design and the decisions | Before designing or building |
| [`.agents/blueprints/COMMUNITY_BACKEND.md`](.agents/blueprints/COMMUNITY_BACKEND.md) | The design of accounts, server and database | Before changing them |
| [`.agents/blueprints/COMMUNITY_CONTRIBUTIONS.md`](.agents/blueprints/COMMUNITY_CONTRIBUTIONS.md) | The design of what people send, and of the public pages | Before changing them |
| [`.agents/blueprints/BERRIANE.research.md`](.agents/blueprints/BERRIANE.research.md) | What is known about the town, and how sure it is | Before modelling anything |
| [`.agents/blueprints/BERRIANE.next.md`](.agents/blueprints/BERRIANE.next.md) | What the first version leaves open | Before proposing or choosing new work |
| [`data/landmarks.json`](data/landmarks.json) | The landmark database: names, coordinates, history, pictures, confidence | Before modelling, moving or describing a landmark |
| [`assets/download/INDEX.md`](assets/download/INDEX.md) | Every collected file, with source, licence and permitted use | Before using a file |
| `.agents/skills/` | The skills these folders follow | When working on those folders |

If documents disagree with the code, the code is right: correct the document. The context follows the `project-context` skill.

## Blueprints, plans and progress

Larger changes are designed, planned and tracked with the
`blueprint-plan-progress` skill (`.agents/skills/blueprint-plan-progress/`), in
three files that share one name:

| File | Holds |
|---|---|
| `.agents/blueprints/<NAME>.md` | The design: goal, reasons, decisions, risks. The *why* and *what*. |
| `.agents/plans/<NAME>.md` | The work: phases, files, tasks, tests, "done when". The *how*. |
| `.agents/plans.progress/<NAME>.progress.md` | The status: checkboxes, results, decisions and deviations log. |

- Read all three before working on a change they cover; continue from the
  first unchecked item.
- Status lives only in the progress file; update it as each step is done.
- Ask before changing a decision the user made.
- Commands: `/blueprint`, `/plan`, `/plan-continue`, `/plan-status`. Each is
  defined in the skill's `commands/` folder; read that file when one is used.

The main trio is `BERRIANE`. Accounts, the server, the database and Docker have their own: `COMMUNITY_BACKEND`. What
people send, and the home page and its neighbours: `COMMUNITY_CONTRIBUTIONS`.

## Rules

1. **Berriane only.** Ghardaïa city, Beni Isguen, Melika and Bounoura are never the model. Regional M'zab references only fill missing
   details and are marked. Check each picture before using it: pictures of other towns circulate under the name of Berriane.
2. **Every landmark has two confidence levels, position and look**, and a list of what is uncertain. Never raise one without a source.
   Never place a landmark at a guess.
3. **Files marked "Reference only" never get into the application**, not even as a texture or a traced drawing.
4. **Every downloaded file goes to `assets/download/` and gets a line in its index**: source, author, licence, permitted use. That
   folder is never committed. The line of a picture names the real place it shows. Pictures of other towns go to
   `images/other-towns/`.
5. **The official OPVM plan wins over OpenStreetMap.** OSM has the name "Barbora" on the wrong mosque.
6. Texts about places are neutral and have a source. No labels for religious communities, no faces, no number plates.
7. Ask before anything that costs money, a new dependency, or publishing. Commit only when the owner asks.
8. **A named landmark gets its own model, never a generic building.** No two mosques or minarets share a shape. Parts without a source stay
   plain; do not invent an arch, dome or minaret.
9. **Check which state a picture shows.** The Barbora mosque was rebuilt between 1958 and 1960; only its minaret is old. Lost states are told
   in texts, not modelled as today's town.
10. Write documents in plain, short sentences.

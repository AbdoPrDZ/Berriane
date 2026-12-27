# Project context

A short memory of the project for whoever works on it next. It is derived from the code. **If it disagrees with the code, the code is
right: correct this file.** It follows the `project-context` skill in `.agents/skills/`.

Berriane is the real town of Berriane in 3D for the browser, built with React, React Three Fiber and shaders of its own. It stands at `/town/`. Beside it stand a
home page, pages of texts, contributing, accounts and a dashboard, with a small server and a database. The town works without them. The town is worked out from maps and hand-written data.
The owner's brief asks for a town that people from there recognise, and for honesty about what is not known.

| File | Read it when |
|---|---|
| [`architecture.md`](architecture.md) | You change how the page loads, draws, moves or stores something |
| [`data.md`](data.md) | You change the town: streets, houses, plants, landmarks, texts, pictures |
| [`accounts.md`](accounts.md) | You change any page beside the town, the server, its tables or Docker |
| [`conventions.md`](conventions.md) | You write code or texts. Also holds the traps that already cost time |
| [`workflows.md`](workflows.md) | You add a landmark, look at your work, measure, or finish a change |
| [`config.md`](config.md), [`structure.md`](structure.md) | You change this memory itself |

Not here, because it has a better home: commands and folders ([`README.md`](../../README.md)), rules of the owner
([`AGENTS.md`](../../AGENTS.md)), reasons and decisions (blueprints of [the town](../blueprints/BERRIANE.md) and
[the accounts](../blueprints/COMMUNITY_BACKEND.md)), facts about the town
([research](../blueprints/BERRIANE.research.md)), what was done and why it differs from the plan
([progress](../plans.progress/BERRIANE.progress.md)).

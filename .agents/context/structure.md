# Structure of the context

| File | Holds | Does not hold |
|---|---|---|
| `README.md` | What this is, and which file to read for which work | Knowledge itself |
| `config.md` | Update mode, detail, scope | |
| `structure.md` | This table | |
| `architecture.md` | How the parts of the page work together, and the rules that keep it fast | Lists of files or functions; reasons that are in the blueprint |
| `data.md` | How `data/`, `scripts/` and `ui/public/assets/` depend on each other; coordinates | Facts about the town; sources and licences |
| `accounts.md` | How the pages beside the town, the server, the database and Docker work together | Routes, tables and roles one by one: they are in the blueprint |
| `conventions.md` | Rules for code and texts, and known traps | Rules of the owner that are in `AGENTS.md` |
| `workflows.md` | Steps for work that comes again and again | Commands that the readme explains |

- Level `minimal`: `README.md`, `config.md`, `structure.md`, `architecture.md`.
- Level `standard`, used now: all files above.
- Level `detailed`: `domains/`, one file for a part of the town that needs its own explanation. Make one only when a file above gets longer than
  about 120 lines because of it.
- Numbers that change with every measurement belong in the progress file, not here.

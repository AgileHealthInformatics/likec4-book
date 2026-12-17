# Companion examples

Fenmoor Community Health is a fictional organisation. Every file here is constructed for the book *Architecture as Code with LikeC4*.

Tested on Linux with Node.js 24.24.0, npm 11.21.3, likec4 1.62.0 and TypeScript 7.0.2. likec4 1.62.0 requires Node.js 22.24.0 or later. Not yet tested on Windows or macOS.

Run every command from this folder.

    npm ci                 # install the pinned versions from package-lock.json
    npm run validate       # check the Chapter 3 model
    npm run preview        # draw it in a browser (Ctrl+C to stop)
    npm run typecheck      # check the TypeScript scripts without running them

## Folders

| Folder | Chapter | Contents |
|---|---|---|
| `fenmoor/` | 3 | Starter model at context level |
| `ch04/` | 4 | Containers, audience views, dynamic view and deployment view |
| `ch05/` | 5 | Typed relationships, tags, durable keys, `glossary.md` and `relationship-rules.json` |
| `ch07/` | 7 | Catalogue records, generated source, authored notes and views |
| `scripts/` | 5 to 7 | TypeScript scripts, run with `node scripts/<name>.ts <workspace>` |
| `case/` | 4 | Fictional evidence files from the Fenmoor project folder |
| `fixtures/` | 3 to 7 | Test fixtures and reference answers. Deliberately broken inputs are labelled at the top of each file |

Each chapter folder is a separate LikeC4 workspace. Name the folder in every command, for example `npx likec4 validate ch04`. Without a folder name LikeC4 reads every workspace under `examples` at once and reports duplicates.

Copy fixtures and workspaces into `scratch/` before changing them. Git ignores `scratch/`.

`ch07/generated/` is written only by `scripts/generate-catalogue.ts`. Do not edit it by hand.

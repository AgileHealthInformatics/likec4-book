# Companion examples

Fenmoor Community Health is a fictional organisation. Every file here is constructed for the book *Architecture as Code with LikeC4*, except `ch11/candidates.json`, which is saved output from an AI model.

Tested on Linux with Node.js 24.24.0, npm 11.21.3, likec4 1.62.0, TypeScript 7.0.2 and Vitest 5.1.2. likec4 1.62.0 requires Node.js 22.24.0 or later. Not yet tested on Windows or macOS.

Run every command from this folder.

    npm ci                 # install the pinned versions from package-lock.json
    npm run validate       # check the Chapter 3 model
    npm run preview        # draw it in a browser (Ctrl+C to stop)
    npm run typecheck      # check the TypeScript scripts without running them
    npm run policy         # run the Chapter 9 rule tests on ch05
    node scripts/ci.ts     # run every check, as in Chapter 10, with logs in reports/

## Folders

| Folder | Chapter | Contents |
|---|---|---|
| `fenmoor/` | 3 | Starter model at context level |
| `ch04/` | 4 | Containers, audience views, dynamic view and deployment view |
| `ch05/` | 5 | Typed relationships, tags, durable keys, `glossary.md` and `relationship-rules.json` |
| `ch07/` | 7 | Catalogue records, generated source, authored notes and views |
| `ch11/` | 11 | Fictional interface note, prompt, saved AI candidates, review decisions and a constructed refactoring proposal |
| `ch12/` | 12 | Fictional EA export, mapping register, identifier crosswalk, records, generated source and views |
| `changes/` | 8, 10 | Fictional change requests |
| `rules/` | 9, 10, 12 | Rule records, publication rules and the ownership file |
| `tests/` | 9 | Vitest rule tests |
| `ci/` | 10 | GitHub Actions workflow. Inert here. Copy it to `.github/workflows/` to use it |
| `scripts/` | 5 to 12 | TypeScript scripts, run with `node scripts/<name>.ts` |
| `case/` | 4 | Fictional evidence files from the Fenmoor project folder |
| `fixtures/` | 3 to 11 | Test fixtures and reference answers. Deliberately broken or proposed inputs are labelled at the top of each file |

Each chapter folder is a separate LikeC4 workspace. Name the folder in every command, for example `npx likec4 validate ch04`. Without a folder name LikeC4 reads every workspace under `examples` at once and reports duplicates.

Copy fixtures and workspaces into `scratch/` before changing them. Git ignores `scratch/`, and also `reports/`, `site/` and `releases/`, which the Chapter 10 and 12 scripts create.

`ch07/generated/` and `ch12/generated/` are written only by `scripts/generate-catalogue.ts`. Do not edit them by hand.

The rule tests read the workspace name from the `WORKSPACE` environment variable. In a Linux or macOS shell write `WORKSPACE=fixtures/ch09-breach npx vitest run`. In PowerShell write `$env:WORKSPACE='fixtures/ch09-breach'; npx vitest run`.

`ch11/candidates.json` records its provenance at the top. It is not evidence about Fenmoor or about the AI model.

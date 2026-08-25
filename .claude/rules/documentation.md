# Documentation Rules

## CLAUDE.md is loaded into every session

Whatever it says is taken as true without checking, so a stale claim in it is worse than no claim —
it propagates into work that never thinks to question it. Treat it as code that ships, not as prose.

## When a change makes it untrue, fix it in the same change

Before finishing any change that adds, removes, or renames one of these, re-read CLAUDE.md and
correct whatever it now states wrongly:

- a workspace package or an app
- a dependency between workspaces
- a root `package.json` script or a documented command
- a tool, linter, or framework named in **Stack**
- a top-level directory in **Repo Map**

Nothing enforces this. There is no check — it is on whoever makes the change.

## Never write a dependency list from memory

Read the manifests. Closures are not obvious: `@bloxswaps/nest` pulls in `@bloxswaps/redis`, so an
app depending on `nest` depends on `redis` transitively even though nothing imports it directly.

Adding a workspace dependency to an app means editing two places:

1. the app's row in CLAUDE.md's **Cross-Package Imports** table
2. the `paths:` filter in `.github/workflows/staging-<app>-deploy.yaml`

The second is the one that bites. Those workflows only run when a push changes a file matching
their filter, so a package missing from it means changes to that package deploy nothing — the app
keeps running old code, with no failed job to notice. The filter must list the app's **full**
closure, direct and transitive, not just what it imports by name.

Only the staging workflows have `paths:` filters; production deploys are `workflow_dispatch` and
promote whatever image staging last validated.

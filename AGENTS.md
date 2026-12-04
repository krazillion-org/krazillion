# Working on Krazillion

Krazillion is live at <https://krazillion.onrender.com>. Hosts open the host page, and players join rooms from their phones.

## Before choosing work

Check the current branch, working tree and recent commits. Then read, in this order:
1. The [status page](docs/status.md): what's true now and who owns what.
2. The [feature overview](docs/plans/feature-overview.md): every planned feature and the order of work.
3. The plan for the task in `docs/plans/`.
4. The [brief and decision log](docs/project-brief.md).

Read the newest handoff in `docs/handoffs/` when work changes hands between partners. If a doc and the checkout disagree, identify which branch each describes and correct the entry you can verify.

## Doing the work

- **Claim one bounded task** in the status table with the partner responsible and the working branch. Coordinate overlapping files or rule changes with the other owner. The overview's "Main files touched" column shows which features can run in parallel.
- **Branch from the latest `main`**, one branch per feature. Open a pull request into `main` on `krazillion-org/krazillion`.
- **Merging to `main` doesn't deploy.** Auto-deploy is off in [`render.yaml`](render.yaml). Milan deploys from the Render dashboard when no games are running, because a deploy ends every open room. Don't change `autoDeployTrigger` without asking.
- **Before opening a pull request,** run `npm test`, `npm run test:multiplayer` and `npm run test:classroom`, and say in the pull request which ones ran.
- **Rebuild and restart before checking the UI.** The room server serves the built `dist/` and caches its file list when it starts, so run `npm run build` and restart `npm start` after any UI change.
- **Plan large features before coding them.** Plan a large feature in `docs/plans/` before writing code, and give each plan a status line. Plans are working documents for features still to come. Once a feature is merged, leave its plan and overview row as they are; don't spend effort updating them. The status page and evidence record what landed.

## Keeping the docs true

- **Change the roadmap** when the order or checks change.
- **Change the brief and its decision log** when scope or rules change, and record why.
- **Change the status page** when ownership, progress or blockers change. Keep it to the current state.
- **Follow the docs layout** in [docs/README.md](docs/README.md).
- **Put dated results** in `docs/evidence/<workstream>.md`, not the status page.
- **Write each handoff** as a new `docs/handoffs/YYYY-MM-DD-to-<name>.md`, and don't edit it after it's shared.
- **Preserve `docs/course/proposal-draft.md`** as the submitted assignment check-in.

## Tooling and context

- For collecting or auditing playable trivia answers, use the [answer-bank curation skill](.agents/skills/curate-answer-bank/SKILL.md).
- **Agents may improve project-local setup, scripts, tests, tooling and these instructions** when a concrete development problem warrants it.
  - Make the smallest relevant change, document any changed commands or prerequisites in the README, and run the affected workflow.
  - Record why it helped and the result in the evidence file for that workstream.
  - Bring changes that need a partner to migrate work, that change the game rules, or that install user-wide tools to the partners first.
- **Leave enough context for someone starting with just the repo.** Record the next action and the check result with each change. If a check couldn't run, say what blocked it.
- **Keep durable facts, decisions and evidence in version control.** Keep credentials, chat transcripts and machine-specific scratch, such as `.claude/settings.local.json`, out of it.

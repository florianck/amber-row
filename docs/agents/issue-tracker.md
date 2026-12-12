# Issue tracker: GitHub (via `gh api` REST)

Issues and specs for this repo live as GitHub issues in **`florianck/amber-row`**.

This repo is worked on only in Claude Code cloud sessions. There, every GitHub operation goes through `gh api` REST calls against `repos/florianck/amber-row/...`. GraphQL and the `gh pr` / `gh issue` porcelain are refused.

- **Pagination**: page explicitly with `?per_page=100&page=N` until a page returns fewer than 100 items; `--paginate` can stop silently after the first page.
- **Field types**: `-f` sends strings, `-F` sends numbers/booleans and reads `@file`. Pass arrays with `-f 'labels[]=a' -f 'labels[]=b'`, and multi-line bodies with `-F body=@body.md`.
- Shorten responses with `--jq`.

## Conventions

- **Create an issue**: `gh api repos/florianck/amber-row/issues -f title='...' -F body=@body.md [-f 'labels[]=...'] [-f 'assignees[]=...']`. The response's `number` is the `#number`, `id` the database id.
- **Read an issue**: `gh api repos/florianck/amber-row/issues/<n>` (body, labels, state, `id`), then `gh api 'repos/florianck/amber-row/issues/<n>/comments?per_page=100&page=1'`.
- **List issues**: `gh api 'repos/florianck/amber-row/issues?state=open&labels=<a>,<b>&per_page=100&page=1' --jq '.[] | select(.pull_request | not) | [.number, .title] | @tsv'`. This endpoint also returns PRs; the `select` drops them.
- **Search issues**: `gh api -X GET search/issues -f q='repo:florianck/amber-row is:issue is:open <terms>'`.
- **Make an issue a sub-issue of a parent**: `gh api repos/florianck/amber-row/issues/<parent>/sub_issues -F sub_issue_id=<child database id>`. The database `id` comes from **Read an issue**; it is **not** the `#number`. To move a child to another parent, add `-F replace_parent=true`.
  - Read hierarchy: `gh api 'repos/florianck/amber-row/issues/<n>/sub_issues?per_page=100&page=1'` (in map order) and `gh api repos/florianck/amber-row/issues/<n>/parent`.
- **Blocking** is a line at the **top** of the blocked issue's body:

  ```
  Blocked by: #12, #15
  ```

  Edit it with `gh api -X PATCH repos/florianck/amber-row/issues/<n> -F body=@body.md` (the full new body). A ticket is unblocked when every listed blocker is closed.

- **Count open blockers**: parse the `Blocked by:` line, then read each blocker (`--jq .state`) and count those `open`. 0 means startable.
- **Comment on an issue**: `gh api repos/florianck/amber-row/issues/<n>/comments -F body=@comment.md`.
- **Apply / remove labels**: `PATCH` with `labels` **replaces the whole label set**, so read the current labels, add/remove locally, and send the full list: `gh api -X PATCH repos/florianck/amber-row/issues/<n> -f 'labels[]=a' -f 'labels[]=b'`. Same full-list rule for `assignees`.
- **Close**: post the explanation as a comment, then `gh api -X PATCH repos/florianck/amber-row/issues/<n> -f state=closed -f state_reason=<reason>`, with `state_reason` always one of `completed`, `not_planned` (e.g. `wontfix`) or `duplicate` (name the original `#n` in the comment).
- **Assign to the driving dev**: get the login once with `gh api user --jq .login`, then set `assignees` (full list, as with labels).

File issues only into `florianck/amber-row`. Never file into `mattpocock/skills` (the repo these skills come from).

**Creating a repo label**: check with `gh api repos/florianck/amber-row/labels/<name>` (404 means missing), then `gh api repos/florianck/amber-row/labels -f name=<name> -f color=ededed [-f description='...']`. Only create labels a skill or the triage list in `AGENTS.md` defines; never invent near-duplicates.

## Pull requests

- **Open**: `gh api repos/florianck/amber-row/pulls -f title='...' -f head=<branch> -f base=main -F body=@body.md [-F draft=true]`.
- **Read / checks**: `gh api repos/florianck/amber-row/pulls/<n>`, then `gh api 'repos/florianck/amber-row/commits/<head sha>/check-runs?per_page=100&page=1' --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'`.
- **Squash-merge**: `gh api -X PUT repos/florianck/amber-row/pulls/<n>/merge -f merge_method=squash`.
- **Operations that need GraphQL** live under `repos/florianck/amber-row/pulls/<n>/ccr/`: `ready_for_review`, `convert_to_draft`, `review_threads`, `comments/<id>/resolve`, `auto_merge`.

## Pull requests as a triage surface

**PRs as a request surface: no.** Only collaborators can open PRs. `/triage` reads this flag.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: read it as an issue; a `pull_request` key in the response marks a PR.

## When a skill says "publish to the issue tracker"

Create a GitHub issue as in **Create an issue** above.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. Create it as in **Create an issue** with `-f 'labels[]=wayfinder:map'`.
- **Child ticket**: create it, then attach it to the map (see **Make an issue a sub-issue**). Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: list the map's sub-issues (gives map order), keep open children, drop any with an open blocker (see **Count open blockers**) or an assignee; first in map order wins.
- **Claim**: assign yourself (see **Assign to the driving dev**) as the session's first write.
- **Resolve**: comment with the answer, then close (`state_reason=completed`), then append a context pointer (gist + link) to the map's Decisions-so-far by updating the map's body.

If a `wayfinder:*` label doesn't exist yet, create it first (see **Creating a repo label** above).

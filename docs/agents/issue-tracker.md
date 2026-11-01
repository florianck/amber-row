# Issue tracker: GitHub (via GitHub MCP)

Issues and specs for this repo live as GitHub issues in **`florianck/amber-row`**.

This repo is worked on only in Claude Code cloud sessions. There, the `gh` CLI is restricted to **search**; every other operation uses the GitHub MCP tools (`mcp__github__*`). If a tool is deferred, load it with `ToolSearch` (`select:mcp__github__issue_write,...`) before calling it. Always pass `owner: "florianck"`, `repo: "amber-row"`.

## Conventions

- **Create an issue**: `mcp__github__issue_write` with `method: "create"`, `title`, `body` (Markdown, multi-line is fine), optional `labels`, `assignees`.
- **Read an issue**: `mcp__github__issue_read` with `method: "get"` (body, labels, state, hierarchy flags, database `id`), then `method: "get_comments"` for the comments.
- **List issues**: `mcp__github__list_issues` with `state: "OPEN"` / `"CLOSED"` and optional `labels` filter. Use `fields` (e.g. `["number","title","labels","assignees"]`) to keep responses small, and paginate via `after` = previous `pageInfo.endCursor`.
- **Search issues** (the one place `gh` is allowed): `gh api -X GET search/issues -f q='repo:florianck/amber-row is:issue is:open <terms>'`.
- **Make an issue a sub-issue of a parent**:
  - At creation: `mcp__github__issue_write` with `method: "create"` and `parent_issue_number: <parent>`.
  - Afterwards: `mcp__github__sub_issue_write` with `method: "add"`, `issue_number: <parent>`, `sub_issue_id: <child database id>`. The database `id` comes from `issue_read` `get`; it is **not** the `#number`. To move a child to another parent, add `replace_parent: true`.
  - Read hierarchy: `issue_read` with `method: "get_sub_issues"` / `"get_parent"`.
- **Blocking**: the MCP toolset has no endpoint for GitHub's native issue dependencies, so blocking is expressed as a line at the **top** of the blocked issue's body:

  ```
  Blocked by: #12, #15
  ```

  Edit it with `issue_write` `method: "update"` (send the full new `body`). A ticket is unblocked when every listed blocker is closed.
- **Count open blockers**: parse the `Blocked by:` line, then `issue_read` `get` each blocker and count those with `state: "open"`. 0 means startable.
- **Comment on an issue**: `mcp__github__add_issue_comment` with `issue_number` and `body`.
- **Apply / remove labels**: `issue_write` `method: "update"` with `labels` **replaces the whole label set**. So first read the current labels (`issue_read` `method: "get_labels"`), add/remove locally, then write the complete list back.
- **Close**: post the explanation with `add_issue_comment`, then `issue_write` `method: "update"`, `state: "closed"` and always a `state_reason`: `"completed"`, `"not_planned"` (e.g. `wontfix`), or `"duplicate"` together with `duplicate_of: <n>`.
- **Assign to the driving dev**: get the login once via `mcp__github__get_me`, then `issue_write` `method: "update"` with `assignees` (full list, same replace semantics as labels).

File issues only into `florianck/amber-row`. Never file into `mattpocock/skills` (the repo these skills come from).

**Creating a repo label**: MCP has no label-create endpoint, but GitHub auto-creates unknown labels when they're applied. So applying a new label via `issue_write` `labels` creates it (grey `ededed`, no description). Check first with `mcp__github__get_label`. Only create labels a skill or `docs/agents/triage-labels.md` actually defines; never invent near-duplicates. Colour/description can be set afterwards at https://github.com/florianck/amber-row/labels.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the MCP equivalents:

- **Read a PR**: `mcp__github__pull_request_read` with `method: "get"`, `"get_comments"`, and `"get_diff"`.
- **List external PRs for triage**: `gh api -X GET search/issues -f q='repo:florianck/amber-row is:pr is:open -author:florianck'`, then read each with `pull_request_read`.
- **Comment**: `add_issue_comment` with the PR number as `issue_number`.
- **Labels**: `issue_write` `method: "update"` with the PR number (PRs are issues for labels; same replace semantics).
- **Close**: `mcp__github__update_pull_request` with `state: "closed"`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: try `pull_request_read` `get` first and fall back to `issue_read` `get`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue as in **Create an issue** above.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. Create with `issue_write` `method: "create"`, `labels: ["wayfinder:map"]`.
- **Child ticket**: create with `issue_write` `method: "create"`, `parent_issue_number: <map>`. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: `issue_read` `method: "get_sub_issues"` on the map (gives map order), keep open children, drop any with an open blocker (see **Count open blockers**) or an assignee; first in map order wins.
- **Claim**: assign yourself (see **Assign to the driving dev**) as the session's first write.
- **Resolve**: `add_issue_comment` with the answer, then close (`state_reason: "completed"`), then append a context pointer (gist + link) to the map's Decisions-so-far by updating the map's `body`.

If a `wayfinder:*` label doesn't exist yet, it's created on first use (see **Creating a repo label** above).

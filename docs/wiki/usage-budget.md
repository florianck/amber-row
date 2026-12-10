# Usage budget

Since 2026-12-10 Amber Row is built on the small (20 €) Claude plan. Its usage limit resets in 5-hour windows, so starting work freely is over: an agent cut off by the limit wastes what it used and costs extra when resumed. Slower but uninterrupted beats fast and broken off.

## Rules for starting agents

1. **One agent at a time.** The next starts only when the previous has reported. No parallel implementers, reviewers or researchers.
2. **Sonnet implements.** Ticket work, fixes and maintenance run on Sonnet. Opus only for specs, architecture and hard diagnosis.
3. **Small tickets.** A ticket an agent ships in well under 100 model calls. A feature like shared Cabinets (#130) is split into tickets shipped one after another, not one agent run.
4. **Wait for CI cheaply.** Check CI at most every 10 minutes; while waiting do nothing else that grows the context. Keep command output short (`tail`, `grep`, `--jq`).
5. **Lean coordinator.** The coordinating session subscribes to no PR activity and starts a fresh session per feature instead of running for days.
6. **No retry storms.** When an agent hits the limit, resume it once after the reset; don't relaunch it from scratch.

## Where usage went (5–10 December 2026)

Measured from the 32 session transcripts (coordinator plus subagents); shares weighted by token price.

- **3,094 model calls**, each resending the agent's whole context: on average about 150,000 tokens, the top tenth over 270,000.
- **54 %** went on re-reading that cached context, **34 %** on rebuilding the cache, **12 %** on output (the code and text actually written).
- The cache expires after about 5 minutes idle. Every CI wait (up to 15 minutes) and every resume after a limit cut rebuilds the whole context: the 34 %.
- Old sessions are **not** re-read; compaction summaries are small and shrink the context.

| Share  | Session                                                       |
| ------ | ------------------------------------------------------------- |
| 12.8 % | Shared Cabinets (#130): 308 calls in one run, compacted once  |
| 12.6 % | First implementation PR (5 December)                          |
| 11.9 % | Coordinator session: 509 calls, woken by 132 GitHub PR events |
| 10.7 % | UX audit                                                      |
| 7.8 %  | Crop photo on the edit page (#144)                            |
| 6.8 %  | Up to three photos (#138)                                     |
| 5.1 %  | Add a Bottle with several photos (#140)                       |

CI polling and waiting were only 10–15 % of an implementer's calls; the bulk is the normal edit–test loop at a large context. So the levers are fewer calls per agent (small tickets), a cheaper model, and no two agents burning the same window.

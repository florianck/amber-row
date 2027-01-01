---
status: accepted, total cost amended by ADR-0031
amends: the second kind of call on the Operator's key in ADR-0003, the five features and the project count of ADR-0009, the places for state in ADR-0011, the scope of ADR-0012, the total spend of ADR-0015, the persisted root keys of ADR-0018, the eval of ADR-0020
---

# Claude suggests a Tasting, code orders it

An Owner with friends at home wants a Tasting from their own Cabinet, with a sensible order and something to say about each spirit. Smoke and cask influence decide that order, and a Bottle does not record them. So Claude picks the Bottles, estimates smoke and richness, and writes the texts in one call. A Domain rule then sorts the Drams, because the order must be testable and must not change from one answer to the next.

## Decisions

- `Tastings` is the sixth feature. A Tasting belongs to a Cabinet; its Members may all change it, and it goes with the Cabinet.
- A Dram has its own identity, its own copy of the facts and texts the guide shows, and an optional link to a Bottle. A Tasting therefore outlives its Bottles, and a Dram from somebody else's Bottle stays possible later. The photo is not copied; it is read from the Bottle while that is in the Cabinet.
- A save of a Tasting locks its Cabinet first, then the Tasting, then Bottles, and deleting a Cabinet locks it before it removes anything. Another order can deadlock.
- Claude's texts about a Dram never mention its position or its neighbours, so they stay true when a Member changes the Line-up. The Thread may describe the arc of the evening and is dropped when the Line-up changes. Hints about the position are derived from the stored traits.
- Claude sees only names, facts and texts of the suitable Bottles and the Wish. It never sees private notes, Stock, photos, usernames or the Cabinet's name. The Wish is not stored.
- One suggestion offers Claude at most 40 of the suitable Bottles. Regions take turns, so that the choice stays varied; within a region chance decides, and a Bottle with a description or tasting notes has three chances instead of one. It is drawn anew for every suggestion, so no Bottle is left out for good, but a Wish can only be met from the Bottles drawn.
- An answer that breaks a rule (wrong number, unknown or repeated Bottle, missing text) is refused as a whole. It is neither repaired nor retried.
- Tasting Suggestions have their own Allowance (10 per Owner and month) and Budget (60 a month), reserved and released like Autofill's, so an evening never uses up the Autofills. Lining up by hand always works.
- Once a suggestion is reserved, the call no longer follows the request's cancellation: if the phone goes to sleep, the Tasting is saved all the same.
- `tastings` is persisted for reading offline. The Dram being shown is in the URL. The last one shown is also kept in `localStorage`, because a phone that ends the installed app loses the URL.
- A Tasting's texts are plain German columns, not texts per language: its Members read them on one evening, and Guests never see them.
- The manual eval also covers Tasting Suggestions, through a second console, `tools/tasting-eval`, in the same workflow.

## Cost

Measured with the eval, a suggestion from 8 to 10 Bottles costs about 1.5 to 2.2 US cents and takes 8 to 11 seconds. At that size a Tasting Budget of 60 costs about €1 to €2 a month, and with Autofill's Budget unchanged the total rises from about €10 to about €11 to €12.

**Worst case, an estimate that no run has measured:** a suggestion offers at most 40 Bottles, each with up to 400 characters of description and 200 for each of three notes. That is about 16,000 input tokens, or 3.2 US cents at $2 per million, and about 4.7 US cents with the answer. A Tasting Budget of 60 then costs about $2.80, roughly €2.50 to €3, and the total reaches about €12.50 to €13, below the €15 spend limit of ADR-0015.

The total exceeds the amount in ADR-0015. On 2026-12-30 the owner accepted it, with the Autofill Budget, the Tasting Budget of 60 and the Allowance of 10 unchanged, and limited the Bottles offered to 40 instead of 100.

## Considered options

- **Claude also decides the order:** one rule less in code, but the order could not be tested and would not hold after a change.
- **Code also selects the Bottles:** it cannot honour a Wish, and it knows neither smoke nor cask.
- **A second call that writes the texts after sorting:** twice the wait and nearly twice the cost for sentences the UI can derive.
- **Sharing Autofill's Budget:** would keep the total exact, but ties two features together, and one evening could keep others from adding Bottles.
- **Reading Dram data live from the Bottle:** a past Tasting would change or vanish with its Bottles.

## Consequences

- The Budget counts successful suggestions. An answer Claude gave but a rule refused costs money without counting, as for Autofill; the Console limit bounds that.
- Whether Vercel lets the container finish a request whose client has gone is not documented. If it does not, the reservation of that call stays used and no Tasting appears; the app sends the Member to the list instead of offering a second paid call.

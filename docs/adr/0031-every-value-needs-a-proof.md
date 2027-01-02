---
status: accepted on 2027-01-01, not built yet (spec #198)
amends: model knowledge without web search in ADR-0003, the Source Language's texts in ADR-0012, the spend of ADR-0015 and ADR-0030, the eval of ADR-0020
---

# Every value needs a proof

Autofill fills a Bottle from its label and from what the model knows. Nobody can tell a true value from an invented one. The owner decided that a value is filled only if the label or a serious web source proves it, and that it stays empty otherwise. A test showed that Haiku with web search proves about 90 % of the fields ([concept](../research/2027-01-01-belegte-flaschendaten-konzept.md), [source rule](../research/2027-01-01-quellenregel-aussagen-statt-seiten.md)).

## Decisions

- **The scan reads only the label.** A **Lookup** then starts by itself. Saving is locked while it runs, because the Owner reads everything before it is saved. It ends by success, failure, 150 seconds, cancelling or an empty allowance, and each of them frees saving.
- **Who speaks decides, not the site.** Every web value needs a word-for-word quote from a page opened in that Lookup. Code checks the quote, a second Haiku call judges who says it and whether it says so. Reader comments, community tags and summaries never count. Nose, palate and finish also need the producer or a site on a short list in the code, because anonymous shop texts cannot be recognised otherwise.
- **The label wins** over the web. A page that states another strength than the label proves nothing for this Bottle. Contradicting web values are not kept.
- **Without a strength on the label, editions are kept apart.** Every page about the Bottle (one naming it, or quoted for an edition-dependent value) states a set of its own strengths. If the sets share exactly one strength, it may be filled; if they share several, the strength stays empty; if they share none, only producer, country, region and style stay. Which edition the Owner holds cannot be known then, so no majority or source rank picks one: age, description and taste would mix editions.
- **Only the Bottle's own strength counts.** Distilling, cask entry and wine strengths, discounts and shares of a mash or cask are recognised by the words around them, in German and English. The list errs towards keeping a page: an unrecognised wording drops it or empties the strength, as before.
- **Proofs are stored with the Bottle,** in `bottle_proofs`, and change with its values. A text's Proofs belong to the Source Language. Members see them; no Guest endpoint returns them.
- **The server signs what it proved.** A scan and a Lookup return a Receipt, made with ASP.NET Data Protection, which the form sends back on save. The Bottle keeps a Proof only where the saved value equals the signed one. Any other changed value becomes the Owner's own entry, so an edit needs no logic in the client and a Proof cannot be forged or go stale. A request without the list of Receipts comes from an older client and yields "origin unknown".
- **Steps are streamed as NDJSON** over the POST that starts the Lookup. The steps are real: Claude's own stream says which page it opens.
- **A changed name or strength starts nothing.** The form asks, and only "Neu suchen" looks up again. Own edits stay, and the old Lookup's answers are ignored.
- **A Lookup Allowance of 10 and a Lookup Budget of 40 a month,** reserved before the call. A failed or timed-out Lookup is given back. One that found nothing, was cancelled or lost its connection counts, because it was paid and the server cannot tell a cancel from a lost connection. Scans drop to 20 per Owner and 60 in all.
- **The name, strength and other label facts are all Claude learns.** Pages are data: a page can at worst suggest a wrong value, which still needs a quote and the judge. Our server opens no address itself, and only `https` links are shown.

## Cost

Measured per Lookup: about 6 US cents, at most about 10.5 on average if Claude bills the long-prompt price. With a full month of 60 scans, 40 Lookups and 60 Tasting Suggestions that is about 4.70 to 7.00 USD, below the total in ADR-0030. The Console limit can go down from about 15 € to 8 USD. No second research round starts from 10 US cents on.

## Considered options

- **Saving first and looking up in the background:** unread values would be on the Bottle.
- **A list of trusted sites for everything:** it would have removed 32 facts in the test, 31 of them usable, and needs upkeep.
- **No list at all:** the test accepted three doubtful tasting notes.
- **Trusting Proofs the client sends:** simpler by one small port, but a stale or wrong Proof would look as good as a true one.
- **Keeping the result on the server until the save:** needs a table and its clean-up; the Receipt needs neither.
- **Server-sent events:** `EventSource` cannot send a POST body, and with `fetch` its framing brings nothing over one JSON object per line.
- **Polling or a queue:** more requests or another service, for 40 Lookups a month.

## Consequences

- A Proof shows that somebody wrote it, not that it is true. A wrong source, a sister bottling of the same strength and a mistranslation can pass.
- A Lookup takes about 50 seconds, and closing the app loses it.
- A request stays open for up to 150 seconds. Vercel allows 300, and 40 Lookups use about 1 of the 360 GB-h of ADR-0029. That the CDN passes the container's stream on without buffering is assumed until the first deploy shows it; if it does not, the steps arrive late but the result still does.
- Until the clean-up, `POST /api/autofill` keeps its old behaviour for clients that do not ask for the label only.
- Backups cover the new tables. Deleting an account removes its Lookup Allowances; Proofs go with their Bottle.

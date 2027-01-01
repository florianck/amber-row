# Whisky data sources: research notes (checked 2026-12-31 UTC)

Orientation only, not legal advice. [P] = primary page read. [S] = search summary / secondary only. [J] = my judgement.

## APIs and datasets

### Whiskybase

- API page https://www.whiskybase.com/wp/api returned 403 to fetch; content below [S]: licensed partner feed, access by e-mail/form, terms scoped per partner; catalogue, community ratings, retail/auction prices, imagery; no member reviews/tasting notes; no public price; third-party "Whiskybase APIs" unlicensed.
- Terms [P] https://www.whiskybase.com/page/disclaimer : database rights asserted; licence excludes downloading/copying/collection of contents, commercial use (unless a plan allows), public display; personal use only.
- robots.txt [P] https://www.whiskybase.com/robots.txt : Content-Signal search=yes, ai-train=no, use=reference (ai-input not set), declared as Art. 4 DSM reservation; ClaudeBot, anthropic-ai, Claude-Web disallowed (Claude-User not listed).
- Coverage [S]: 220,000-250,000+ bottles, batch-level entries (e.g. A'bunadh per batch). Member submissions, fact-checked by specialists https://support.whiskystats.com/support/solutions/articles/101000432666-where-is-the-bottle-information-coming-from- [P]
- Plus (consumer) EUR 4.99/month, 49.99/year [S] https://www.whiskybase.com/wp/plus

### Whiskystats (Whiskybase family)

- https://data.whiskystats.com/getting_started/first_steps [P]: API key with membership credits, B2B on request, 100 req/min; documented fields are prices/market values by whisky_id. https://www.whiskystats.com/whisky-data-api 403.

### WhiskyDB (dataengineered)

- https://whiskydb.dataengineered.io/ [P]: ed. 2026.11, 3,742 bottlings; ABV sourced for only 1,044 (rest default 40.0!); "not a tasting-notes dataset" (contradicts a search summary claiming otherwise); barcode or US label ID ~99% (mostly from TTB/OFF); USD 49 once or per month, commercial internal/in-app use, no redistribution; purchase "Currently unavailable". OFF rows stay ODbL.

### WhiskyHunter

- https://whiskyhunter.net/terms-of-use/ [P]: personal and non-commercial only incl. API/MCP; commercial needs written consent. Auction/retail prices; https://whiskyhunter.net/api/distilleries_info/ works (name, country). No ABV/tasting data documented.

### WHISKY:EDITION (whiskyedition.de)

- Search index [S] shows a public CC BY 4.0 API with reviews, no registration: https://whiskyedition.de/entwickler . On 2026-12-31 that URL returns 404 and the homepage is a STRATO parking page [P]. Treat as dead. Also https://github.com/NickBolles/Whaikey-app/pull/120 [S].

### Distiller

- https://distiller.com/terms-of-service [P]: bans scraping, building databases, non-personal and commercial use. https://distiller.com/faq [P]: API only for select partners (contact); tasting notes written in house by expert panel. No price.

### whisky.de / whisky.com

- No API or data licence found [S]. whisky.de 403 even for robots.txt; whisky.com robots has the same content signals and AI-bot blocks as Whiskybase [P]. Same company runs both (privacy notice) [S].

### Whiskyfun

- No licence/API found; pages carry copyright notice [S]. robots.txt open [P]. Use: link to reviews, ask for permission for anything more.

### DramLog / oanor / others

- https://thedramlog.com/ [P]: free keyless API, "bottle facts are shared"; licence (CC BY 4.0 per [S]) not confirmed; size unknown; no tasting notes [S].
- https://oanor.com/api/whisky-api/llms.txt [P]: 86 distilleries flavour scores (Wishart dataset), EUR 0-26/month, no data licence. Not useful.

### Wikidata

- CC0 https://www.wikidata.org/wiki/Wikidata:Licensing [P]. SPARQL today: 63 items instance/subclass-of whisky (Q281), 0 with GTIN, 12 with ABV. Useless for bottlings (may help for distillery facts, not measured).

### Open Food Facts

- ODbL (database) + DbCL; images CC BY-SA https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/tutorials/license-be-on-the-legal-side/ [P]. Commercial use allowed with attribution and share-alike of derivative databases [S]. Keep OFF data in a separate table, don't merge into own catalogue.
- Product API test (EANs typed from memory, so misses may be wrong codes): 7 of 10 found, 5 with ABV (Lagavulin 16, Ardbeg 10, Laphroaig 10, Glenfiddich 12, Talisker). Category totals not obtained (search login-gated, category page 503).

### TTB COLA (US label approvals)

- https://www.ttb.gov/regulated-commodities/labeling/cola-public-registry [P]: no login, records from 1999, label images ~48 h after approval. CSV max 500 rows per search; CC0 per data.gov [S]. ABV only on label images/details [S, unverified]. US market labels only.

### GS1

- Verified by GS1: 30 free queries/24h, no public API https://support.gs1.org/support/solutions/articles/43000734075-how-many-queries-can-a-user-perform-using-the-verified-by-gs1-service-on-gs1-org- [S]; member API via national organisation; GS1 US Data Hub from USD 6,500 [S]; GS1 Germany price not found. Returns few attributes (brand, name, net content), no whisky fields [J].
- GDSN data pools are subscription B2B [S].

### Affiliate feeds (Awin etc.)

- The Whisky Exchange on Awin, merchant 400 https://www.thewhiskyexchange.com/affiliates [S, old page]; Abbey Whisky 31365; The Whisky Shop on Adtraction. Master of Malt and whisky.de/whic.de programmes not found. Feed terms visible only to approved publishers; not verified whether feeds may feed a catalogue. Feeds are for promoting the shop's offers (link back), not a reference database [J].

### Kaggle / GitHub

- e.g. https://baselight.app/u/kaggle/dataset/koki25ando_22000_scotch_whisky_reviews (scraped from Whisky Advocate), andrewgdunn/scotchit (from books) [S]. No clear rights; do not use commercially.

### Web search as a source

- Claude web search: USD 10/1,000 searches + tokens, allowed_domains/blocked_domains, citations must be shown to end users https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-search-tool [P]
- Claude web fetch: no extra fee; refuses robots.txt-disallowed URLs; no JavaScript rendering https://platform.claude.com/docs/en/agents-and-tools/tool-use/web-fetch-tool [P]

## Law (orientation)

- § 87a UrhG: database with substantial investment in obtaining/verifying/presenting https://dejure.org/gesetze/UrhG/87a.html [P]
- § 87b: maker controls reproduction/distribution/communication of whole or substantial part, and repeated systematic use of insubstantial parts that harms exploitation https://dejure.org/gesetze/UrhG/87b.html [P]
- CJEU C-762/19 CV-Online: infringement where extraction/re-utilisation adversely affects the maker's investment https://www.scl.org/12290-cjeu-search-engine-copying-of-databases-infringes-sui-generis-right-where-it-adversely-affects-database-maker-investment/ [S]
- Facts as such not protected by copyright; a concrete wording of a tasting note can be if original enough (OLG Koeln on product texts https://www.wbs.legal/urheberrecht/werbeagenturen-aufgepasst-olg-koln-bestatigt-urheberrechtsschutz-fur-werbetexte-und-produktbeschreibungen-11842/) [S]. No ruling on tasting notes found.
- § 44b: copies for automated analysis of lawfully accessible works; delete when no longer needed; excluded if reserved, online only machine-readably https://dejure.org/gesetze/UrhG/44b.html [P]. It does not license republishing texts or rebuilding a database [J].
- OLG Hamburg 5 U 104/24 (10.12.2025): plain-language reservation not machine-readable enough https://staemmler.legal/rechtsprechung/olg-hamburg-5-u-104-24/ [S]. BGH I ZR 281/25 referred questions to CJEU on 17.12.2026, incl. what "machine-readable" means https://www.beck-aktuell.de/heute-im-recht/rechtsprechung/bgh-izr28125-vorlagefrage-eugh-data-mining-ki-training-2026-12-17 [S]. Open law.

## Barcodes

- A'bunadh batches #39, #66, #71, #75 listed with same EAN 5010739261523; some other batches/markets differ (80432516171 US 750 ml; 5000299620182) [S] e.g. https://www.whiskybase.com/whiskies/whisky/219294/aberlour-abunadh-batch-75
- GS1 GTIN rules require a new GTIN for declared net content changes https://ref.gs1.org/standards/gtin-management/ [S]; no rule found requiring one per ABV/batch. EAN = product + size + often market, not batch.

## Competitors (prices mostly [S])

- Whiskybase app: label + barcode scan, own database; free, Plus 4.99/49.99 EUR https://play.google.com/store/apps/details?id=com.whiskybase.whiskybase
- Distiller: expert panel notes; free tier; Pro price not found.
- Whizzky: label scan; user flavour profiles + official notes; free https://www.whizzky.net/ [P: no data source stated]
- WhiskyCircle: label scan, AI flavour profile, community corrections, hosted/blind tastings, festival mode https://whiskycircle.app/features [P]; no price/bar offer stated.
- SipScan USD 49.99/yr https://www.usesipscan.com/ ; mAI Whisky USD 2.99-3.99/month https://apps.apple.com/us/app/mai-whisky/id6761735863 ; MaltIQ from USD 2.99/month https://maltiq.app/ ; BarShelf USD 3.99/month https://barshelfapp.com/en ; Potion.bar USD 7.99/month ; Maltbook EUR 9.99 once https://maltbook.advema.de/en/
- Tasting/bar adjacent: Tasting Bro (web link) https://tasting-bro.com/ ; Whiskey Social (bars per bottle) ; WhiskeyMate (bars publish menu) .
- Complaints (app store only) [S]: wrong scans, hard to correct, missing bottles (Bevvy, Whizzky). No Reddit/enthusiast threads found.

## Trust order [J, no survey found]

1 label of the bottle in hand (ABV, batch, age, size, cask statements) 2 producer / independent bottler page 3 Whiskybase 4 specialist retailer (often copies producer text) 5 named reviewer (taste only) 6 model memory.

## Not verified

Whiskybase partner price/terms/fields; whisky.de terms; affiliate feed fields and terms; GS1 Germany price; OFF whisky coverage; web-agent latency and accuracy; which user agent Anthropic's tools send to the blocked sites; trust ranking.

# Web-check audit: sonnet-web and haiku-web (2026-12-31)

Method: WebFetch on cited pages; where 403/429/404/empty, WebSearch results or the citation snippet only. No workarounds. S = the cited page confirms it for this bottling; U = cited page not readable; N = not supported; W = wrongly cited.

## Counts (ABV, age, cask, chill filtration, colouring; non-"unknown" only; talisker has none)

| arm | values | cited S | cited U | N | W | uncited | | sonnet-web | 43 | 25 | 18 | 0 | 0 | 0 | | haiku-web | 39 | 8 | 6 | 0 | 0 | 25 | Sonnet U: 16 of 18 corroborated by another readable trail page; 2 (Redbreast chill, colour; whiskybase) rest on the snippet "Colored Chill Filtered". Haiku uncited: 16 of 25 corroborated by a readable page in haiku's own trail; 9 not checked/blocked (Lagavulin 4, Redbreast 4, Saentis age 1).

## Sonnet-web per value

lagavulin: age U(whisky.com; dram1 ok), ABV U(dram1 ok), casks U(snippet ok), chill S(dram1), colour U(dram1 ok) redbreast: age U, ABV U (both official; kosherwinedirect ok), casks S(kosherwinedirect), chill U, colour U abunadh: age U(whisky.de), ABV U(finedrams ok), casks S, chill S, colour S (finedrams) glenallachie: age U(TWE; kensington ok), ABV/casks/chill/colour S(kensington) st-kilian: age U(whiskybase; barleymania ok), ABV U(whisky.com search list; whiskylady, myspirits ok), casks/chill/colour S saentis: all 5 S borders: age U(spiritsbusiness; wire/distillery ok), ABV S, casks U (search confirms), chill S, colour S raer: age S(dramface), ABV U(raer.co.uk empty; scottishgrocer ok), casks S, chill U, colour U (dramface/scottishgrocer ok) carlos: age/ABV/casks S

## Haiku cited

S: abunadh ABV, chill, colour; st-kilian casks; borders age, ABV, casks, chill. U: lagavulin casks, redbreast casks, abunadh age, casks, saentis ABV, casks.

## Carlos I

No age statement on the bottle per vinetur (NAS, age not on label) and Forbes (search snippet, "no age appears on the label"). Six years = total maturation (4 brandy casks + 2 VORS), disclosed by producer. osborne.es and carlosbrandy.com state no total. Only spiritsselection competition title says "6 Years". No label photo seen (carlosbrandy.com curl connection reset). cases.json ageInYears 6 is wrong if the field means age statement; sonnet-web "none" is right.

## Tasting notes

Close translations (source -> German):

- redbreastwhiskey.com: "A complex spicy and fruity aroma with toasted wood notes." -> "vielschichtig, würzig, fruchtig, getoastetes Holz"
- raer.co.uk: "long and mellow, with toffee, sweet spice and soft oak" -> "lang und mild, Toffee, süße Gewürze, sanfte Eiche"
- osborne.es: "balanced smoothness and a dry texture" -> "ausgewogen weich, trocken"
- masterofmalt (haiku): "Dried fruit, honey, vanilla, and cinnamon." -> "Trockenfrüchte, Honig, Vanille und Zimt"
- whiskyintelligence (haiku): "aromas of ripe apples, pears and apricots flows continuously into the nose" -> "Aromen von reifen Äpfeln, Birnen und Aprikosen strömen in die Nase"
- whiskymerchant: "Plum and toffee on the finish." -> "Pflaume und Toffee" Defects: haiku St Kilian palate uses the source's continuation of the nose; haiku GlenAllachie "Orchideenfrüchte" (uncited; source "orchard fruits"); haiku A'bunadh finish "Hafernote" copies htfw "oats" (other copy of same text says "oak"); haiku Saentis notes come from one user comment on whiskybase (67 points).

## Source hosts (classification by me)

sonnet-web 39 hosts: producer 4 (10%), retailer/db 10 (26%), reviewer/trade press 11 (28%), shop/unknown 14 (36%); 47 cited pages: 17/30/23/30%. haiku-web 23 hosts: producer 17%, retailer/db 26%, reviewer 26%, shop/unknown 30%.

## Mechanical checks (run on the 5 fact fields; no bad fact citation found, so every rejection is a false one)

- URL in results/fetched: rejects 0 sonnet values if fetch citations (url null) are mapped to the fetched URL (3 without mapping). Haiku 0.
- Number in cited text (ABV/age digits): rejects 5 of 14 numeric sonnet values, 0 of 3 haiku.
- Keyword for chill/colour in cited text: rejects 4 of 16 sonnet, 1 of 3 haiku.
- All name tokens in title or URL: rejects 9 of 43 sonnet, 1 of 14 cited haiku (naive tokenisation; "inaugural", "Signature Edition One", translated names).
- Require citation: would drop 25 of 39 haiku values.
- Not tested: digit check against full page text (app has only snippets via the API citations).

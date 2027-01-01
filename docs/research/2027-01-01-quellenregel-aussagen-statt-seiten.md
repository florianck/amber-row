# Quellenregel: Aussagen prüfen statt Seiten

Gehört zum [Konzept für belegte Flaschendaten](2027-01-01-belegte-flaschendaten-konzept.md). Empfehlung, noch nicht getestet.

## Warum

- Auf derselben Seite stehen Katalogdaten und Leserkommentare. Im ersten Versuch kam der Geschmack des Säntis von einem einzelnen Whiskybase-Nutzer.
- Die Liste hat in den Testläufen nur 2 von 281 Zitaten direkt abgelehnt, beide von Wikipedia. Gelenkt hat sie vor allem über den Prompt.
- Die zweite Prüfung sieht heute nur Wert und Zitat. Einen Kommentar kann sie so nicht erkennen.

## Regel

| Art der Aussage | Zählt für |
| --- | --- |
| Hersteller über die eigene Flasche | alle Felder |
| Katalogdaten von Shop oder Datenbank | Fakten, nicht Geschmack |
| Eigene Notiz eines Shops oder namentlichen Testers | Geschmack, angezeigt als „Notiz von …“ |
| Leserkommentar, Community-Schlagworte | nichts |
| Zusammenfassung anderer, unklar | nichts |

## Was sich ändert

- Die Seitenliste ist keine Schranke mehr. Es bleiben etwa sechs Suchtipps und die Sperrliste. Wikipedia zählt nur für Hersteller, Land und Region.
- Die zweite Prüfung bekommt Seite, Titel, nächste Überschrift und etwa 600 Zeichen um das Zitat und nennt die Art. Der Code wendet die Tabelle an.
- Der Code lehnt bekannte Kommentarmuster ab, etwa „scored this whisky … points“.
- Die Domain allein macht eine Seite nicht zur Herstellerseite: Die heutige Wortregel ließe auch thebarreltap.com für „Nikka From The Barrel“ zu.

## Gegenargument

Mit Liste gab es keinen falschen Vergleichswert. Im einzigen Vorlauf ohne Schranke (2 echte Flaschen) stammten die Geschmacksfelder einer Flasche von einer Seite, die teils andere Tester zusammenfasst. KI-Texte und kopierte Shoptexte sind nicht zuverlässig erkennbar.

## Test

1. Etwa 20 vorbereitete Textstellen für die zweite Prüfung.
2. Zehn neue Flaschen, zwei davon erfunden, vor allem kleine Hersteller und andere Spirituosen. Höchstens etwa 1,10 USD, noch nicht freigegeben.

Bestanden heißt: kein Kommentar und keine Zusammenfassung angenommen, kein falscher Wert, beide Erfindungen abgelehnt, mindestens 85 % belegt. Sonst bleibt die Liste für die Geschmacksfelder.

## Prompt-Entwurf

```text
No site is trusted as a whole. Judge who makes the statement at the exact place you quote.
Look first at: the producer's own site for everything; whiskybase.com and whisky.de for product data;
masterofmalt.com, thewhiskyexchange.com and named reviewers for tasting notes; rum-x.com for rum.
Other sites are allowed under the same rules.

Never use, on any site, including the producer's:
- reader or customer comments, ratings, user notes and forum posts;
- flavour tags or averages collected from users;
- pages that only summarise others, or that name neither an author nor a responsible publisher;
- text about another bottle, such as recommendations.

Example: a comment says "I thought it tasted of cinnamon". That is one person's impression, not a
statement about what this bottle tastes like. Do not use it, even if several readers say the same.
"Palate: cinnamon and honey" in the producer's text or in the shop's own tasting note may be used.

A user name, date or score next to the quote means a reader wrote it, unless it is a review by a
named author. If you cannot tell who is speaking, leave the field out.
```

# Quellenregel: Aussagen prüfen statt Seiten

Gehört zum [Konzept für belegte Flaschendaten](2027-01-01-belegte-flaschendaten-konzept.md). Getestet am 2027-01-01, in der App nicht gebaut.

## Ergebnis

**Die Liste entfällt für Fakten und bleibt für Nase, Gaumen und Abgang.** Zusätzlich wird bei jedem Zitat geprüft, wer spricht.

- Leserkommentare erkennt die neue Prüfung gut. Dafür braucht es keine Liste.
- Namenlose Shoptexte erkennt sie nicht. Dagegen hilft beim Geschmack nur die Liste.
- Die Pflege bleibt klein: Fehlt dort eine gute Seite, bleibt ein Geschmacksfeld leer. Falsch wird dadurch nichts.

## Regel

| Art der Aussage | Zählt für |
| --- | --- |
| Hersteller über die eigene Flasche | alle Felder |
| Katalogdaten von Shop oder Datenbank | Fakten, nicht Geschmack |
| Eigene Notiz oder Beschreibung eines Shops oder Testers | Fakten; Geschmack nur, wenn die Seite auf der Liste steht |
| Leserkommentar, Community-Schlagworte | nichts |
| Zusammenfassung anderer, unklar | nichts |

Die zweite Prüfung bekommt Seite, Titel, nächste Überschrift und etwa 600 Zeichen um das Zitat und nennt die Art. Der Code wendet die Tabelle an und lehnt bekannte Kommentarmuster selbst ab, etwa „scored this whisky … points“. Die Sperrliste bleibt. Wikipedia zählt nur für Hersteller, Land und Region.

## Test 1: vorbereitete Textstellen

23 selbst geschriebene Stellen, Deutsch und Englisch, dreimal geprüft. Die richtigen Antworten standen vorher fest. **69 von 69 Urteilen waren richtig.** 14 Stellen mussten abgelehnt werden, 9 angenommen. Dabei waren Leserkommentare, Schlagworte, ein Gästebuch beim Hersteller, zwei Zusammenfassungen, eine andere Flasche und ein eingeschmuggelter Befehl an die KI.

Die Stellen sind deutlicher als echte Seiten. Wer sie schreibt, kennt auch die Regel.

## Test 2: zehn neue Flaschen

Getestet wurde ohne jede Liste, nach den Ergebnissen wurde nichts geändert. Eingabe war nur der Name.

|  | Ergebnis |
| --- | --- |
| belegte Felder | 87 von 88 (99 %) |
| erfundene Flaschen abgelehnt | 2 von 2 |
| Abweichung von den Vergleichswerten | 0 von 27 |
| Leserkommentare angenommen | 0 von 87 |
| erkennbare Zusammenfassungen angenommen | 0 von 87 |
| Fehler beim Nachlesen | 2 von 87 |
| zweifelhafte Geschmacksfelder | 3 von 24 |
| gute Aussagen zu Unrecht abgelehnt | 2 Sätze von 16 in Beschreibungen |
| Dauer, Median (Maximum), echte Flaschen | 48 s (82) |
| Kosten je echter Flasche, Obergrenze im Mittel (Maximum) | 8,9 ct (14,9) |
| Kosten zusammen, beide Tests, Obergrenze | 0,79 USD |

- **Fehler 1:** Bei Kilkerran wurde „turkish delight“ zu „Türkischer Honig“. Das ist etwas anderes. Die Quelle war der Hersteller, die Liste hätte nicht geholfen.
- **Fehler 2:** Bei Mackmyra steht als Region „Gävleborgs län“. Das gezeigte Zitat nennt nur den Ort Gävle.
- **Zweifelhaft:** Nase, Gaumen und Abgang von Caol Ila 12 kamen von thebarreltap.com. Dort steht kein Verfasser und keine Herkunft, und der Aufbau wirkt wie ein KI-Text. Ein anderer Shop schreibt fast dasselbe. Die Herstellernotiz liest sich anders: kaum Rauch, Badeöl, Mundwasser. Bewiesen ist die Herkunft nicht.
- **Unvollständig:** Bei Mackmyra nennt das Feld nur zwei von mehreren Fassarten.
- **Zu Unrecht abgelehnt:** Bei Revolte hielt die Prüfung einen Satz von Difford's Guide für eine Zusammenfassung. Bei Kilkerran fehlte ihr der Flaschenname im Zitat.

## Was die alte Liste getan hätte

Dieselben Antworten, nur nachträglich gefiltert: Die Liste hätte **41 von 87 Feldern** gestrichen, 32 Fakten und 9 Geschmacksfelder.

| Gestrichen | Felder | Urteil |
| --- | --- | --- |
| Fakten | 32 | 31 brauchbar, 1 schlecht belegt (Region Mackmyra) |
| Geschmack Ziegler (falstaff.com) | 3 | gut, Fachmagazin |
| Geschmack Mackmyra (thebarreltap.com) | 3 | brauchbar, klingt nach übernommenem Herstellertext |
| Geschmack Caol Ila (thebarreltap.com) | 3 | zweifelhaft |

Bei Fakten schadet die Liste also fast nur. Bei Geschmack traf sie drei zweifelhafte und sechs brauchbare Felder. Mit der Empfehlung wären 78 von 88 Feldern (89 %) geblieben. Das ist gerechnet, nicht gemessen: Mit Liste im Prompt hätte Haiku andere Seiten gesucht und vielleicht mehr gefunden.

Angenommene Zitate kamen von 12 Seiten, am häufigsten von masterofmalt.com (29 von 102), thebarreltap.com (17) und falstaff.com (14).

## Bestanden?

| Bedingung, vorher festgelegt | Ergebnis |
| --- | --- |
| kein Kommentar, keine Zusammenfassung angenommen | ja, soweit erkennbar; Caol Ila bleibt offen |
| kein falscher Wert | **nein**, „Türkischer Honig“ |
| beide Erfindungen abgelehnt | ja |
| mindestens 85 % belegt | ja, 99 % |

Streng gelesen ist der Test **nicht bestanden**. Für diesen Fall stand vorher fest: Die Liste bleibt für die Geschmacksfelder. Der Übersetzungsfehler allein spräche nicht für eine Liste, der Fall Caol Ila schon.

## Was zehn Flaschen nicht zeigen

- Acht echte Flaschen sind sehr wenig. Auch bei 0 Fehlern in 27 Vergleichswerten könnte die wahre Quote bei rund 10 % liegen.
- Echte Leserkommentare kamen kaum vor die zweite Prüfung. Whiskybase wurde einmal geöffnet, zitiert wurde nichts. Ob der Prompt oder die Prüfung schützt, trennt der Test nicht.
- Die empfohlene Mischung lief selbst noch nicht. Das Eval (#203) muss sie mit neuen Flaschen messen.
- Nachgelesen hat nur Claude, meist anhand des Zitats und seines Umfelds.

## Beim Bau

- Auf die Liste für Geschmack gehört falstaff.com. Seiten ohne erkennbaren Verfasser gehören nicht darauf.
- Zitate aus Kopfdaten der Seite verbieten. Im Test standen mehrere dort.
- Alter immer als Zahl speichern: Einmal kam „12 Years“.
- Zu den Fehlern passen zwei Zeilen im Prompt: „turkish delight“ = Lokum; die Region muss im Zitat stehen.
- Die Skripte des Experiments sind gelöscht (letzter Stand: Commit `ee2d488`). Die Regel steht im Lookup-Adapter, die Textstellen in `eval/lookup/excerpts.json`, das Eval in `tools/lookup-eval`.

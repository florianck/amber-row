# Konzept: Flaschendaten, denen man glauben kann

> Überholt durch [Belegte Flaschendaten](2027-01-01-belegte-flaschendaten-konzept.md): Zahlen und Umgang mit Modellwissen gelten nicht mehr.

Stand 2026-12-31. Entscheidungsvorlage, nichts davon ist gebaut. Umrechnung: 1 USD = 0,91 EUR (Annahme). „ct“ meint US-Cent, wenn nicht anders angegeben.

## 1. Empfehlung in Kürze

**Nach jedem Scan läuft automatisch eine Websuche mit Haiku 5.5.** Das Formular ist nach dem Scan sofort benutzbar. Beschreibung und Verkostungsnotizen kommen etwa 9 Sekunden später dazu, jeweils mit Link zur Quelle. Findet die Suche nichts, bleibt das Feld leer.

- Der Scan (Sonnet, Fotos) liest das Etikett. Er schreibt künftig keine Verkostungsnotizen und keine Beschreibung mehr.
- Die Websuche (Haiku, nur Text) schreibt diese Texte aus Quellen und bestätigt oder ergänzt die Fakten.
- Das Etikett gewinnt immer gegen das Web.
- Ein Kontingent von 1 bis 2 Prüfungen pro Person ist bei diesen Preisen nicht nötig. Es würde nur Cent sparen und die meisten Flaschen ungeprüft lassen.
- Vor dem Bau steht ein zweiter, größerer Messlauf für rund 1 USD. Haiku hat bisher zu selten Quellen genannt, und außer Whisky wurde nichts getestet.

Ein strengerer Prompt ohne jede Websuche kann sofort raus. Er dürfte das Erfinden schon weitgehend abstellen, der Preis sind mehr leere Felder.

## 2. Was die Messung zeigt

10 Abfüllungen, ein Durchlauf, Eingabe war nur der Name. Selbst aus den Rohdaten nachgerechnet:

|  | Sonnet ohne Web | Sonnet + Web | Haiku + Web |
| --- | --- | --- | --- |
| richtige Referenzwerte von 48 | 26 | 48 | 47 |
| falsch / offen | 0 / 22 | 0 / 0 | 0 / 1 |
| Kosten im Mittel (Maximum) | 0,4 ct (0,6) | 14,1 ct (20,8) | 2,5 ct (3,7) |
| Dauer Median (Maximum) | 2,9 s (3,8) | 9,7 s (15,1) | 9,0 s (11,7) |
| Werte mit Quellenangabe* | keine | 79 von 81 | 44 von 80 |

\* Produzent, Land, Region, Alter, Alkohol, Fässer und die drei Verkostungsnotizen, soweit nicht „unknown“.

Die erfundene Flasche (Talisker 13 Amarone) haben alle drei abgelehnt.

### Was der erste Blick auf die Zahlen verdeckt

1. **Der Test unterschätzt den heutigen Scan.** Er bekam nur den Namen, die App hat Fotos. Von den 22 Werten, die Sonnet ohne Web offenließ, kann die App 15 überhaupt speichern. Fünf davon sind der Alkoholgehalt, und der ist auf EU-Etiketten Pflicht. Der Gewinn durch das Web ist bei den Fakten also kleiner als „26 gegen 47“.
2. **13 der 48 Werte hat die App gar nicht als Feld:** Fässer (7), Kühlfiltration (4), Farbstoff (2).
3. **Der größte Gewinn liegt bei den Texten.** Ohne Web und mit strengem Prompt gab es Verkostungsnotizen nur für 2 von 10 Flaschen (Lagavulin 16, Redbreast 12). Mit Web gab es sie für alle 9 echten.
4. **Der strenge Prompt wirkt.** Im früheren Test mit 28 Flaschen und app-ähnlichem Prompt hat das Modell für die erfundene Flasche Notizen erdichtet. Mit „Never guess“ schrieb es bei derselben Flasche „unknown“. Das ist ein Einzelfall, aber die Richtung ist klar.

### Abweichungen von den bisher genannten Zahlen

- Median: 9,7 s statt 9,9 s (Sonnet) und 9,0 s statt 9,2 s (Haiku).
- „Etwa 92 % der Modellaussagen stimmen“ gilt ohne die beiden Fallen-Flaschen (220 von 238). Mit ihnen sind es 89 %. Fast der ganze Rest war nicht überprüfbar, nur eine Aussage war klar falsch.
- „Haiku zitiert etwa die Hälfte“ stimmt über alle Felder. Bei den fünf Faktenfeldern des Audits waren es nur 14 von 39.
- Haiku hat keine einzige Seite geöffnet. Es arbeitet nur mit dem, was die Suche liefert.

## 3. Optionen im Vergleich

Kosten pro Monat für Scan plus Prüfung, ohne Tastings. Der Scan ist mit 1,5 ct angesetzt.

| Option | je Flasche | 10 / 40 / 100 Flaschen | Wartezeit | Urteil |
| --- | --- | --- | --- | --- |
| A nur besserer Prompt | 1,5 ct | 0,14 / 0,55 / 1,37 € | wie heute | sofort machen, reicht allein nicht für Texte |
| B Suche im Scan-Aufruf (Sonnet) | mind. 15,6 ct (Schätzung) | 1,42 / 5,69 / 14,21 € | Formular grob 10 bis 20 s gesperrt (Schätzung) | nein: teuer und genau die Wartezeit, die du nicht willst |
| **C automatisch danach, Haiku** | **4,0 ct** | **0,36 / 1,45 / 3,62 €** | **Formular wie heute, Texte rund 9 s später** | **Empfehlung** |
| D automatisch danach, Sonnet | 15,6 ct | 1,42 / 5,69 / 14,21 € | wie C, rund 10 s | Rückfallplan, falls Haiku den Messlauf nicht besteht |
| E Haiku, Sonnet für Reste (Annahme: 20 %) | 6,8 ct | 0,62 / 2,48 / 6,19 € | bis etwa 27 s bei Resten | nein: zweiter Weg im Code für einen offenen Wert von 48 |
| F nur auf Knopfdruck, Haiku | 1,5 bis 4,0 ct | höchstens wie C | wie C | nur für vorhandene Flaschen; bei neuen vergisst man es |

**Warum Haiku?** Beim Inhalt war es im Test praktisch gleichauf, bei einem Sechstel des Preises. Die Schwächen sind Form und Belege: fehlende Quellen, einmal kaputtes Zeilenformat, Sprachpatzer wie „Orchideenfrüchte“. Dagegen hilft ein festes JSON-Format mit einer Quellen-URL pro Feld. Ob Haiku die URL dann zuverlässig liefert, ist **ungetestet** und deshalb das Ziel des Messlaufs.

**Warum nicht „dynamic filtering“?** Bei drei Flaschen kein Nutzen, keine Quellenangaben, 5 von 15 Werten offen.

## 4. Kontingent und Budget

### Deine Idee: 1 bis 2 Prüfungen pro Person und Monat

6 Personen × 2 = 12 Prüfungen. Mit Haiku sind das **0,27 € im Monat**. Wer 20 Flaschen hat, bräuchte 10 bis 20 Monate, bis alles geprüft ist. Solange steht der Text, dem du nicht traust, weiter in der Karte. Knappheit löst hier ein Kostenproblem, das es mit Haiku nicht gibt.

Mit Sonnet sähe es anders aus, siehe Abschnitt 11.

### Vorschlag

Kein neues Kontingent, sondern die vorhandenen Zähler mitbenutzen. Jeder beantwortete Claude-Aufruf zählt eins, also braucht eine neue Flasche zwei (Scan und Prüfung).

|                                | heute     | neu                       |
| ------------------------------ | --------- | ------------------------- |
| Autofill-Kontingent pro Person | 30        | 60 (= 30 neue Flaschen)   |
| Autofill-Budget für alle       | 600       | 200 (= 100 neue Flaschen) |
| Tasting-Budget                 | 60        | 60                        |
| Limit in der Claude Console    | etwa 15 € | etwa 8 €                  |

Rechnung bei voll ausgeschöpftem Budget:

- 100 Scans × 1,5 ct + 100 Prüfungen × 2,48 ct = 3,98 USD = 3,62 €
- 60 Tastings × 2,2 ct = 1,32 USD = 1,20 €
- **Summe: 4,82 €**

Realistisch sind 40 neue Flaschen und wenige Tastings, also etwa **1,50 bis 2 €**.

Schlimmster Fall: 200 reine Prüfungen zum Höchstpreis von 3,7 ct plus alle Tastings ergeben 7,86 €. Darum das Console-Limit bei etwa 8 €. Die heutigen Zähler erlauben rund 9,40 €, dein Ziel von 5 € war bisher also nicht abgesichert.

Die 1,5 ct pro Scan stammen aus der Zeit mit einem Foto. Heute sind es bis zu drei. Bitte nach dem ersten Monat gegen die Console prüfen.

Die Anzeige „Noch 27 von 30“ erscheint nur noch, wenn es knapp wird. Sonst lenkt sie ab.

### Der spielerische Rahmen

Statt als Guthaben taugt die Idee als Figur: der **Kellermeister**. Das passt zu Amber und klassischem Interieur.

- Während der Suche: „Der Kellermeister schlägt nach …“
- Danach: „Der Kellermeister hat 5 Angaben belegt.“
- Ohne Treffer: „Der Kellermeister kennt diese Flasche nicht. Die Texte bleiben leer.“

Im Glossar steht der sachliche Begriff, der Kellermeister ist nur UI-Text:

> **Source Check** (Quellenprüfung): Claude's web search for one Bottle's facts and texts, each with the page it was found on. It never replaces what the label shows or an Owner typed. _Avoid_: Verification, fact check, web scan

„Verification“ wäre zu viel versprochen: Die Prüfung findet Quellen, sie beweist nichts.

## 5. Was man in der App sieht

### Zustände eines Werts

| Zustand | Anzeige im Formular | nach dem Speichern |
| --- | --- | --- |
| vom Etikett | keine Markierung | keine |
| im Web gefunden | „Gefunden bei whisky.de“ mit Link | Quelle auf der Flaschenseite |
| nur Modellwissen | „Nicht belegt – bitte prüfen“ (heute „Ergänzt – bitte prüfen“) | kleiner Hinweis, nur für Mitglieder |
| unbekannt | leer, „Nicht gefunden“ | Feld fehlt |
| selbst eingetragen | keine Markierung | keine |

Tippt jemand in ein Feld, verschwindet die Herkunft: Dann ist es seine Angabe.

### Regeln

- **Füllen:** Die Prüfung schreibt nur in leere Felder und in unberührte Modellwerte. Etikett und Getipptes bleiben stehen.
- **Widerspruch:** Das Etikett gewinnt. Hinweis: „Im Web stehen 43 % (whisky.de), auf deinem Etikett 46 %.“
- **Falscher Batch:** Der Alkoholgehalt dient als Fingerabdruck. Haiku nennt den Alkoholgehalt der gefundenen Abfüllung. Weicht er vom Etikett ab, übernimmt der Code daraus weder Alter noch Texte, sondern nur Produzent, Land und Region. Meldung: „Nur eine andere Abfüllung gefunden.“ Das fängt nicht jeden Fall, zwei Batches können gleich stark sein.
- **Fehler, Zeitüberschreitung, offline:** Das Formular bleibt benutzbar, die Texte bleiben leer, es gibt „Erneut nachschlagen“. Ein Fehlschlag zählt nicht.
- **Vor dem Ergebnis gespeichert:** Die Flasche wird ohne Texte gespeichert, das Ergebnis verfällt (2,5 ct). Auf der Flaschenseite steht dann „Nachschlagen“.
- **Vorhandene Flaschen:** Derselbe Knopf, keine automatische Massenprüfung. Weicht etwas ab, stehen alter und neuer Wert nebeneinander, und du wählst. 100 Flaschen kosten einmalig etwa 2,30 €.
- **Gäste:** Unter den Texten steht klein „Quellen: whisky.de, lagavulin.com“. Interne Hinweise sehen sie nicht. Die gedruckte Karte bleibt ohne Quellen.

## 6. Verkostungsnotizen

**Problem:** Die gefundenen Notizen sind fast wörtliche Übersetzungen von Shop- und Herstellertexten. Bei Säntis stammen Haikus Notizen aus einem einzigen Nutzerkommentar. „In your own words“ im Prompt hat das nicht verhindert. Auf der Karte per QR-Code sind sie öffentlich lesbar.

**Vorschlag: Stichworte statt Prosa.**

- Je Nase, Gaumen und Abgang höchstens vier Aromen, etwa „Torfrauch, Salz, getrocknete Feige“.
- Bevorzugt Aromen, die mindestens zwei Seiten nennen. Shops kopieren oft den Hersteller, zwei Seiten sind also nicht immer zwei Meinungen.
- Gibt es nur eine Quelle, steht sie dabei: „Laut Hersteller: …“
- Einzelne Nutzerkommentare zählen nicht als Quelle.
- Ohne Quelle bleibt das Feld leer.

Einzelne Aromen sind eher Tatsachen als geschützter Text, die Formulierung kann geschützt sein. Das ist eine Einschätzung, keine Rechtsberatung.

**Beschreibung:** zwei bis drei Sätze aus belegten Fakten, also Brennerei, Herkunft, Fässer, Besonderheit. Keine Werbesprache und keine Geschmacksurteile. Die Fässer landen damit im Text, ein eigenes Feld braucht es vorerst nicht. Kühlfiltration und Farbstoff lassen wir weg.

**Ehrlich dazu:** Geschmack ist nie „wahr“. Belegt heißt hier, dass jemand mit Namen das so beschreibt. Die besten Notizen sind eure eigenen, und das Feld kann man schon heute überschreiben.

**Tasting:** keine eigene Websuche. Es nutzt die gespeicherten Texte und wird automatisch besser. Der Prompt ändert sich so:

- Geschichten nutzen über die konkrete Abfüllung nur gespeicherte Angaben. Allgemeines über Region und Herstellung bleibt erlaubt.
- Fragen bauen auf gespeicherten Notizen auf. Fehlen sie, kommt eine offene Frage. Die App hat dafür schon einen passenden Text: „Woran erinnert euch der Duft: Obst, Gewürze oder etwas ganz anderes?“

## 7. Was wir versprechen können

**Versprechen:** Jeder Text, den die Prüfung schreibt, hat eine anklickbare Quelle. Was nicht gefunden wird, bleibt leer. Das Etikett wird nie überschrieben.

**Nicht versprechen:** dass alles stimmt, dass jede Flasche gefunden wird oder dass die Quelle unabhängig ist.

**Wie klein die Stichprobe ist:** 0 Fehler bei 9 echten Flaschen heißt statistisch nur, dass mit 95 % Sicherheit weniger als etwa 28 % der Flaschen einen Fehler hätten. Die Annahme dabei ist, dass die Auswahl typisch war. Dazu kommt:

- nur Whisky; deine Testfotos enthalten aber auch Rum und Grappa, und Metaxa ist in der App ausdrücklich vorgesehen
- nur ein Durchlauf, nur eine erfundene Flasche
- die Referenz entstand ebenfalls per Websuche und musste schon einmal korrigiert werden (Carlos I)
- gemessen außerhalb von Vercel

**Messlauf vor dem Bau** (rund 20 Flaschen, zwei Durchläufe, 40 × 2,5 ct = etwa 1 USD):

- Eingabe wie in der App: Name plus Etikettwerte
- mindestens 6 Flaschen, die kein Whisky sind, 3 erfundene, 3 mit bewusst falschem Batch
- JSON-Format mit URL pro Feld

| Kriterium                                  | weiter mit Haiku, wenn       |
| ------------------------------------------ | ---------------------------- |
| erfundene Flasche akzeptiert               | 0                            |
| falsche speicherbare Fakten                | höchstens 2 %                |
| Werte mit URL aus den eigenen Suchtreffern | mindestens 90 %              |
| Stichprobe: die Seite sagt das wirklich    | mindestens 95 %              |
| falscher Batch erkannt                     | alle                         |
| Notizen von dir gelesen                    | du würdest sie Gästen zeigen |
| 9 von 10 Antworten                         | unter 15 s                   |

## 8. Auswirkungen auf den Code

### Neu und geändert

- **Prüfung:** neuer Port neben `ILabelReader`, eine Claude-Anfrage mit Websuche (höchstens 3 Suchen, kein Seitenabruf), neuer Endpunkt `POST /api/autofill/check`. Eingabe sind nur Name und Etikettwerte. Nie private Notiz, Nutzername oder Name des Barschranks.
- **`FieldSource`** bekommt `Web`, `Suggested<T>` bekommt Quellen-URLs.
- **`ClaudeMessages`** nutzt heute ein Modell für alles und braucht das Modell pro Aufruf.
- **Kontrolle im Code, nicht im Prompt:** Eine URL gilt nur, wenn sie `https` ist und in den Suchtreffern derselben Antwort steht. Sonst wird der Wert verworfen. Der Vergleich des Alkoholgehalts läuft ebenfalls im Code. Ob eine Seite den Wert wirklich enthält, kann der Code so nicht prüfen; das misst nur die Stichprobe.
- **Frontend:** zweiter Zustand im Autofill-Ablauf. Nur die Textfelder warten, der Rest ist frei. Links auf der Flaschenseite und der Karte.

### Gespeicherte Daten

Eine Tabelle `bottle_sources`: Flasche, Feld, Herkunft (Etikett, Modell, Web), URLs, Datum. Keine Zeile heißt „selbst eingetragen oder von früher“, vorhandene Flaschen brauchen also keine Datenmigration. Die Herkunft kommt beim Speichern vom Client; unter Freunden ist das vertretbar.

### Bewusst weggelassen

Gemeinsamer Flaschenkatalog, Zwischenspeicher über Nutzer hinweg, Warteschlange, nächtliche Neuprüfung, Liste erlaubter Domains, zweiter Suchanbieter, eigenes Prüf-Kontingent.

### Fehlerfälle auf Vercel

- Eine Prüfung ist eine normale Anfrage von etwa 10 s; der Rahmen von 300 s ist kein Thema. Zeitlimit in der App: 30 s wie beim Scan.
- Geht das Handy schlafen, kann die Antwort verloren gehen. Dann hilft „Nachschlagen“. Einen Hintergrundjob braucht es nicht.
- Wird der Container mitten im Aufruf beendet, bleibt eine Zählung verbraucht. Das ist heute beim Scan genauso.
- Eine parallele Anfrage kann einen weiteren Container starten. Bei 100 Prüfungen wären das im schlimmsten Fall rund 17 GB-h von 360. Bei der Durchsicht am 15.01. mit ansehen.
- `pause_turn` (Claude unterbricht lange Suchen) kam in 33 Aufrufen nicht vor. Wir behandeln es als Fehlschlag.

### Entscheidungen, die dokumentiert werden müssen

- **`docs/requirements.md`** sagt „from model knowledge only (no web search)“. Vorschlag: „Claude reads the label from the photos; a web search then adds the texts and missing facts, each with its source. What has no source stays empty or is marked.“
- **Neues ADR** „Texts come from a Source Check, with sources“. Es ändert ADR-0003 (keine Websuche), ADR-0015 (Budgetzahlen), ADR-0020 (Eval für die Prüfung) und ADR-0030 (Gesamtkosten).
- **Glossar:** neuer Eintrag Source Check, Autofill Allowance und Budget zählen Scan und Prüfung.
- ADR-0012, 0022, 0023 und 0029 bleiben gültig.

## 9. Reihenfolge

1. **Strenger Scan-Prompt.** Nie raten, Verkostungsnotizen nur bei sicher erkannter Abfüllung, sonst leer. Ohne Web, mit dem vorhandenen Eval prüfbar.
2. **Tasting-Prompt.** Nur gespeicherte Angaben zur Abfüllung, offene Fragen, wenn Notizen fehlen. Ohne Web.
3. **Herkunft speichern.** Etikett oder Modell je Feld, sichtbar auf der Flaschenseite. Ohne Web nützlich: Man sieht dauerhaft, was nicht belegt ist.
4. **Messlauf 2** nach Abschnitt 7. Danach: Haiku, Sonnet mit Ration oder gar kein Web.
5. **Quellenprüfung für neue Flaschen,** mit Links im Formular, auf der Flaschenseite und der Karte, neuen Budgetzahlen, ADR und Anforderungszeile. Der Scan schreibt ab hier keine Texte mehr.
6. **„Nachschlagen“ für vorhandene Flaschen,** mit Gegenüberstellung alt und neu.

Nach Ticket 3 kann man aufhören und hat trotzdem eine ehrlichere App.

## 10. Was du entscheiden musst

1. Websuche zulassen und die Anforderungszeile ändern? (Empfehlung: ja, nach bestandenem Messlauf)
2. Lieber leere Felder als unbelegte Texte? (ja)
3. Budget 200 und Kontingent 60 statt 1 bis 2 Prüfungen pro Person, Console-Limit etwa 8 €? (ja)
4. Notizen als Stichworte statt ganzer Sätze? (ja)
5. Quellen auch für Gäste sichtbar? (ja, klein)
6. Messlauf für etwa 1 USD starten? (ja)
7. Gefällt dir der Kellermeister?

## 11. Der stärkste Einwand

**Vielleicht braucht es die Websuche gar nicht.** Der Name, der Alkoholgehalt und oft das Alter stehen auf dem Etikett. Der strenge Prompt hat im Test nichts erfunden. Das Web liefert vor allem Geschmackstexte, und die sind im Kern Herstellerwerbung, nur jetzt mit Link. Ein Link wirkt vertrauenswürdiger, als er ist. Man könnte nach Ticket 3 aufhören, die Notizen leer lassen und sie beim Tasting selbst schreiben. Das wäre einfacher, billiger und ehrlicher.

Ich empfehle die Suche trotzdem, weil leere Notizen bei 7 von 9 echten Testflaschen dem Ziel „jede Flasche bekommt ihre schöne Seite“ widersprechen und das Ganze bei 40 Flaschen unter 1 € im Monat zusätzlich kostet.

**Was mich umstimmen würde:**

- Du liest die Notizen aus dem Messlauf und findest sie belanglos. Dann nach Ticket 3 aufhören.
- Haiku liefert die Quellen nicht zuverlässig. Dann Sonnet. Nach Abzug der Tastings bleiben 3,80 €, das reicht für etwa 26 neue Flaschen im Monat, also rund 4 pro Person. **Dann wäre deine Idee mit der Ration richtig.**
- Rum, Grappa und Metaxa werden schlecht gefunden. Dann die Prüfung nur für Whisky automatisch starten.

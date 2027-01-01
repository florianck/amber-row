# Konzept: Jede Angabe mit Beleg

Stand 2027-01-01. Entscheidungsvorlage, in der App ist nichts davon gebaut. 1 USD = 0,91 EUR (Annahme), „ct“ sind US-Cent.

**Kurz gesagt:** Haiku kann es. In der Messung waren 90 % der Felder belegt, ohne ein falsches Land, Alter oder einen falschen Alkoholgehalt. „Ohne Ausnahme gefüllt“ geht nicht, „ohne Ausnahme belegt oder ehrlich leer“ schon. Das Nachschlagen startet von selbst, sobald das Etikett gelesen ist, und dauert fast eine Minute. Gespeichert wird erst danach, wenn du alles lesen konntest. Kosten: wahrscheinlich 6 ct je Flasche, mit 40 Flaschen im Monat rund 3 €.

Die Regel für alle Felder, auch die Destillerie: **Etikett, seriöse Seite oder eigene Eingabe. Sonst bleibt das Feld leer.** Was Claude nur „weiß“, zählt nicht.

## 1. Was gemessen wurde

Haiku suchte, öffnete Seiten und belegte 11 Felder je Flasche mit wörtlichen Zitaten. Code prüfte jedes Zitat gegen die geöffnete Seite, ein zweiter Haiku-Aufruf prüfte den Sinn.

|  | Lauf 1 | Lauf 2 (nur ein Teil) |
| --- | --- | --- |
| echte Flaschen | 18, davon 1 abgebrochen | 6 |
| belegte Felder | 169 von 187 (90 %) | 60 von 66 (91 %) |
| mit dem Abbruch als leer gezählt | 169 von 198 (85 %) | – |
| vollständig belegte Flaschen | 8 von 17 | 4 von 6 |
| erfundene Flaschen abgelehnt | 2 von 2 | 1 von 1 |
| Abweichung von den Vergleichswerten | 0 von 54 | 0 von 19 |
| Inhaltsfehler beim Nachlesen | 3 von 169 | 0 von 60 |
| Dauer, Median (Maximum) | 47 s (61) | 52 s (62) |
| Kosten im Mittel, wahrscheinlich / Obergrenze | 5,9 / 10,5 ct | 5,9 / 9,9 ct |

Dauer und Kosten gelten für echte Flaschen.

**Zwei Preise:** Ab 100.000 Token je Anfrage kostet Haiku das Fünffache. Die Obergrenze addiert alle Zwischenschritte einer Anfrage. Einzeln kam kein Schritt über 76.000 Token, darum ist der niedrige Preis wahrscheinlich. Sicher weiß es nur die Abrechnung in der Claude Console. Rund 4 ct je Flasche sind reine Suchgebühr.

**Grenzen der Messung**

- 18 Flaschen sind wenig. Abgestimmt wurde an 8 anderen Flaschen, der Prompt war vor Lauf 1 eingefroren.
- Die Testflaschen sind jetzt verbraucht: Ihre Seiten wurden für Abschnitt 2 untersucht. Der nächste Test braucht neue.
- Eingabe war nur der Name, einmal auch der Alkoholgehalt. **Mit Etikettfotos wurde nicht getestet.**
- Nachgelesen hat nur Claude, anhand der Zitate. Du hast die Texte noch nicht beurteilt.
- Die 11 Felder sind nicht die der App: „Fässer“ gibt es dort nicht; Name, Spirituosenart und Füllmenge wurden nicht geprüft.

### Gehen die Seiten ganz auf?

**Ja, fast alle. Abgeschnitten hat unser eigenes Limit.** 22 Seiten wurden mit 30.000 statt 6.000 Token geöffnet:

- 21 kamen vollständig an. Nur Lagavulin 16 bei whisky.de war noch länger, seine Daten standen aber im gelesenen Teil.
- Bei 6 von 22 standen Fässer oder Verkostungsnotizen **nur** hinter dem alten Schnitt: whisky.de (2), myspirits, banneke, Loch Fyne und The Whisky Exchange (1).
- Bei The Whisky Exchange beginnt der Inhalt erst nach rund 39.000 Zeichen Menü. Gelesen hatten wir etwa 16.500.

Blockiert blieben im Test vor allem htfw.com und whisky-online.com. Wir umgehen keine Sperren.

**Was ein höheres Limit kostet:** Überall 30.000 Token würde Anfragen über die teure Grenze heben, grob 6 ct mehr je betroffener Anfrage. Besser: erste Runde wie bisher, **zweite Runde höchstens zwei Seiten mit je 25.000 Token.** Das bleibt unter 100.000 und kostet geschätzt 0,3 ct mehr. Ob Haiku die längeren Seiten ebenso sauber auswertet, ist **nicht getestet**: Dort stehen auch Leserkommentare und Empfehlungen für andere Flaschen.

## 2. Ist „ohne Ausnahme“ erreichbar?

Nein. Lauf 1 ließ 18 Felder leer:

| Grund | Felder | was hilft |
| --- | --- | --- |
| Text stand hinter unserem Schnitt: Metaxa 12 (Nase, Gaumen, Abgang), Nikka (Land), Borders (Gaumen) | 5 | längere zweite Runde |
| Beschreibung enthielt einen unbelegten Satz | 2 | nur diesen Satz streichen |
| Zitat stand so nicht auf der Seite: Black Ram (Alter) | 1 | Etikett, dort steht es |
| Region nicht belegt | 7 | teils Etikett, sonst leer |
| Aberlour A'bunadh 75: Notizen nur von Lesern | 3 | eigene Notiz |

Im besten Fall wären das 177 von 187, also **rund 95 %**. Das ist eine Schätzung, keine Messung. Den Rest kannst du selbst eintragen.

**„Nicht gefunden“ ist nicht „gibt es nicht“.** Die App unterscheidet:

- **Keine Altersangabe:** Das ist ein Ergebnis, kein Loch. 11 der 169 belegten Felder waren so. Ein Produktname ohne Alter ist aber ein schwacher Beleg; stärker ist, dass auf den Etikettfotos keines steht.
- **Keine einzelne Region:** nur wenn eine Quelle das trägt, etwa „Blend aus Yoichi und Miyagikyo“ bei Nikka, oder wenn du es einträgst.
- **Nicht gefunden:** alles andere. Die App behauptet dann nicht, es gäbe nichts.

## 3. Ablauf

**Entschieden:** Das Nachschlagen startet immer automatisch, ohne Knopf. Solange es läuft, ist Speichern gesperrt. Du liest alles, dann speicherst du. Nichts Ungelesenes landet in der Bar.

1. **Foto.** Sonnet liest nur das Etikett, wie heute in wenigen Sekunden. Name und Alkoholgehalt stehen zuerst im Formular. Das Nachschlagen beginnt sofort.
2. **Nachschlagen, etwa 50 Sekunden.** Das Formular zeigt echte Schritte: „sucht“, „liest whisky.de“, „prüft die Zitate“. Keinen erfundenen Prozentbalken. „Abbrechen“ ist immer da.
3. **Lesen.** Die Werte erscheinen im Formular, neben jedem Feld steht die Quelle. Du änderst oder entfernst, was nicht passt.
4. **Speichern.** Erst jetzt frei.

**Du sitzt nie fest.** Speichern wird auch frei, wenn das Nachschlagen scheitert, nach 150 Sekunden endet, du es abbrichst oder das Kontingent leer ist. Dann bleiben Etikettwerte und eigene Eingaben, der Rest ist leer.

**Vorschlag für die Einzelheiten, noch nicht entschieden:**

- Name und Alkoholgehalt bleiben während der Suche änderbar. Korrigierst du einen davon, wird die Suche verworfen und startet von selbst neu, auch wenn sie schon fertig war. Speichern ist dann wieder gesperrt. Sie startet, wenn du das Feld verlässt, nicht bei jedem Buchstaben.
- Der neue Fund ersetzt nur Werte, die du nicht selbst geändert hast. Eine verspätete Antwort der alten Suche wird ignoriert.
- Jeder Neustart ist eine weitere Suche und zählt zum Kontingent.
- Liest das Foto keinen brauchbaren Namen, startet die Suche, sobald du einen eingetragen hast.

| Weg | Urteil |
| --- | --- |
| **Suche startet von selbst, Formular wartet** | **entschieden:** alles wird vor dem Speichern gelesen |
| Etikett erst bestätigen, dann Suche starten | nein (entschieden): ein Schritt mehr; wäre bei falsch gelesenem Etikett billiger |
| Erst speichern, im Hintergrund suchen | nein (entschieden): Ungelesenes stünde auf der Flasche |
| Entwurf beim Scan speichern | nein: verwaiste Entwürfe müssten aufgeräumt werden |
| Warteschlange oder anderer Dienst | nein: neuer Dienst für rund 40 Suchen im Monat |

**Der Preis:** Du wartest fast eine Minute. Schließt du die App vorher, ist das Ergebnis weg. Auch ein falsch gelesenes Etikett oder ein aufgegebener Scan kostet jetzt eine Suche.

## 4. Vertrauenskette

Den Ablauf steuert Code. Haiku darf vorschlagen, nicht entscheiden.

| Prüfung | fängt |
| --- | --- |
| Seite ist nicht gesperrt; für Geschmack: steht auf der Liste oder ist vom Hersteller | Geschmackstexte unbekannter Shops |
| Seite wurde in dieser Antwort geöffnet | erfundene Links, bloße Suchtreffer |
| Zitat steht wörtlich darauf | erfundene oder übersetzte Zitate |
| Zahl steht im Zitat | falsches Alter, falscher Alkoholgehalt |
| Alkoholgehalt passt zum Etikett | anderer Batch, alte Ausgabe |
| zweiter Haiku-Aufruf liest Sinn und Umfeld | Leserkommentare, fremde Flaschen, Sätze, die das Zitat nicht hergibt |

**Was keine Prüfung fängt:**

- Die Quelle selbst irrt, oder ihr Shoptext wurde von einer KI geschrieben. Das sieht man ihm nicht an.
- Eine Schwesterabfüllung mit gleichem Namen und gleicher Stärke.
- Ein Übersetzungsfehler. Im Test wurde „turkish delight“ zu „Türkischer Honig“.
- Sonnet verliest sich am Etikett. Dagegen hilft dein Blick auf Name und Stärke.

## 5. „Quellen anzeigen“

Im Formular steht die Quelle direkt am Feld. Nach dem Speichern zeigt die Flaschenseite ein Blatt von unten, in der Reihenfolge der Felder. Ein Tipp auf den Link springt, wo der Browser es kann, direkt zum Zitat.

```text
┌──────────────────────────────────────┐
│  Quellen                          ✕  │
│  Metaxa 12 Sterne                    │
│  9 belegt · 1 nicht gefunden         │
├──────────────────────────────────────┤
│  ALKOHOL                             │
│  40 %                                │
│  ▣ Auf dem Etikett  „40% vol“        │
├──────────────────────────────────────┤
│  GAUMEN                              │
│  Orangenschale, Trockenfrüchte       │
│  ┃ „… Noten von Orangenschale und    │
│  ┃  Trockenfrüchten …“               │
│  myspirits.eu · 1. Jan. 2027      ↗  │
├──────────────────────────────────────┤
│  ALTER                               │
│  Keine Altersangabe                  │
│  ▣ Auf dem Etikett steht keine       │
├──────────────────────────────────────┤
│  REGION                              │
│  Nicht gefunden                      │
│  [ Selbst eintragen ]                │
├──────────────────────────────────────┤
│  FÜLLMENGE                           │
│  0,7 l                               │
│  ▣ Auf dem Etikett                   │
│  ⚠ myspirits.eu nennt 1 l         ↗  │
└──────────────────────────────────────┘
```

Die Inhalte sind Beispiele.

- **Widerspruch:** Das Etikett gewinnt. Bei abweichendem Alkoholgehalt übernimmt die App von dieser Seite gar nichts, auch keinen Geschmack.
- **Alte Flaschen:** Werte ohne Beleg heißen „Ohne Beleg (von früher)“, nicht „von dir eingetragen“.
- **Zwei Quellen** sind die Ausnahme: In Lauf 1 hatten nur 13 von 169 Feldern Zitate von zwei Seiten.
- **Zitate** bleiben in der Originalsprache und haben höchstens 25 Wörter. Der Median lag bei 9, zwei von 203 waren länger.
- **Gäste** sehen weder Zitate noch Links, nur die Werte (entschieden). Die Schnittstelle der Karte liefert die Belege gar nicht erst aus. Die Ansicht gehört den Mitgliedern der Bar.

## 6. Kosten und Grenzen

Je neue Flasche: Scan 1,5 ct (gemessen mit einem Foto, heute sind es bis zu drei) plus Nachschlagen.

- wahrscheinlich: 5,9 + 0,3 für die längere zweite Runde = 6,2 ct, mit Scan **7,7 ct**
- Obergrenze: 10,5 + 1,5 = 12,0 ct, mit Scan **13,5 ct**

| neue Flaschen im Monat | wahrscheinlich | Obergrenze |
| ---------------------- | -------------- | ---------- |
| 10                     | 0,70 €         | 1,23 €     |
| 40                     | 2,80 €         | 4,91 €     |
| 100                    | 7,01 €         | 12,29 €    |

**Ein Kontingent braucht es, aber ein größeres als 1 bis 2 pro Person.** Das wären 12 Suchen für 0,68 € und zu wenig, um einen Schrank zu füllen.

|                 | heute, Person / alle | Vorschlag, Person / alle |
| --------------- | -------------------- | ------------------------ |
| Scans           | 30 / 600             | 20 / 60                  |
| Nachschlagen    | –                    | 10 / 40                  |
| Tastings        | 10 / 60              | unverändert              |
| Limit in Claude | etwa 15 €            | 8 USD (7,28 €)           |

Alles ausgeschöpft: 60 × 1,5 + 40 × 6,2 + 60 × 2,2 ct = 4,70 USD = **4,28 €**, an der Obergrenze 7,02 USD = 6,39 €. Rund 5 € hält also beim wahrscheinlichen Preis; das Limit in der Console fängt den Rest. Ein Fehlschlag zählt nicht, kostet aber Geld.

**Automatik kostet mehr Suchen.** Auch abgebrochene Suchen und solche zu aufgegebenen Scans kosten bis zu 6 ct und zählen. Jede Korrektur von Name oder Stärke kostet eine weitere Suche. Die Tabelle rechnet mit einer Suche je Flasche. Ist das Kontingent leer, liest die App nur noch das Etikett und sagt das.

100 vorhandene Flaschen kosten einmalig rund 5,60 €, verteilt auf drei Monate.

## 7. Was sich ändert

**Code**

- Scan: `LabelPrompt` verlangt heute Modellwissen („what you know yourself“). Das entfällt, ebenso `FieldSource.ModelKnowledge`, die Markierung „Ergänzt“ und die Texte aus dem Scan. Der heutige Knopf „Leere Felder automatisch ausfüllen“ füllt aus Modellwissen und entfällt.
- Neu: Port für das Nachschlagen neben `ILabelReader`, die Prüfkette als reiner Code, ein Endpunkt, der Schritte und Ergebnis ins offene Formular meldet. Er speichert nur den Verbrauch, keine Flasche.
- Formular: Sperre, Fortschritt, Abbruch, Quelle je Feld. Die Belege werden mit der Flasche gespeichert.
- `ClaudeMessages` nutzt ein Modell für alles; es braucht Modell und Zeitlimit je Aufruf (Scan 30 s, Nachschlagen insgesamt höchstens 150 s).
- An Haiku gehen nur Name und Etikettwerte, nie private Notiz, Nutzer- oder Schrankname.

**Kleinstes Datenmodell**

- `bottles`: keine neue Spalte, denn die Suche endet vor dem Speichern.
- `bottle_proofs`: Flasche, Feld, Nummer, Art (Etikett, Web, eigene Eingabe), Zitat, Adresse, abweichender Wert, Datum. Wird mit der Flasche gelöscht.
- Kein gemeinsamer Katalog, keine gespeicherten Seiten, kein Verlauf.
- Ändert jemand einen Wert, ersetzt „eigene Eingabe“ die alten Belege.

**Glossar:** _Lookup_ (Nachschlagen), _Proof_ (Beleg), _Lookup Allowance_ und _Lookup Budget_. _Autofill_ wird enger: nur, was die Fotos zeigen.

**Neues ADR „Jede Angabe braucht einen Beleg“**, es ändert:

- 0003: Websuche erlaubt; gelesen wird weiter vor dem Speichern
- 0012: Belege gehören zum deutschen Ausgangstext
- 0015 und 0030: neue Zähler und Gesamtkosten
- 0020: Eval auch für das Nachschlagen

0023 bleibt (ein Scan für alle Fotos). 0029 bleibt: 40 Suchen zu je einer Minute brauchen selbst mit eigenem Container höchstens rund 9 von 360 GB-h im Monat. Bei der Durchsicht am 15.01. trotzdem ansehen.

**`docs/requirements.md`:** „from model knowledge only (no web search)“ wird zu „from the label; a web lookup adds the rest, each value with its source; what has no source stays empty“.

### Tickets

1. **Scan liest nur noch das Etikett.** Kein erfundener Text mehr, auch ohne Websuche. Test: Antwort-Parser, vorhandenes Autofill-Eval.
2. **Belege speichern und „Quellen anzeigen“** für Etikett, eigene Eingabe und „von früher“. Test: Aggregat, Endpunkt, Playwright auf Handybreite.
3. **Nachschlagen als Adapter mit Prüfkette und Eval,** noch nicht im Formular. Liefert die Entscheidung: mit Etikettfotos, langer zweiter Runde, neuen Flaschen.
4. **Nachschlagen im Formular:** startet von selbst, echter Fortschritt, Quelle je Feld, Sperre, Kontingent, ADR und Anforderungszeile. Test: Speichern gesperrt, solange es läuft; frei nach Erfolg, Fehler, Zeitlimit, Abbruch und bei leerem Kontingent; Name korrigiert während und nach der Suche; eigene Änderungen bleiben; verspätete Antwort wird ignoriert; kein Name auf dem Etikett.
5. **Vorhandene Flaschen:** Ein neues Etikettfoto im Bearbeiten-Formular startet denselben Ablauf. Alte unbelegte Werte stehen neben dem Fund, du wählst. Vorschlag, noch nicht entschieden.

Nach Ticket 2 kann man aufhören und hat eine ehrliche App ohne Websuche.

**Dauerhaftes Eval** (von Hand gestartet, nie als PR-Prüfung): Fallliste, vorbereitete Textstellen, Liste für Geschmack und die Auswertung, aber über den echten Adapter wie beim Tasting-Eval. Die Experiment-Skripte werden danach gelöscht. Bestanden heißt: keine erfundene Flasche, kein falscher Vergleichswert, mindestens 85 % belegt, kein Abbruch.

**Unit-Tests der Prüfkette,** ohne Claude:

- Domain ähnlich wie eine gelistete; Unterdomain; Umlaute
- Art der Aussage und Feld: Katalog zählt nicht für Geschmack, Leser für nichts
- Seite nicht geöffnet, Fehlerseite, leere Seite, Weiterleitung
- Zitat mit anderer Typografie gilt, mit geändertem Wort oder Auslassung nicht
- „12“ passt nicht zu „112“ oder „12,5“; „zwölf“ passt
- Stärke auf Etikett und Seite weichen ab
- der Sinnprüfer darf kürzen, nie etwas Neues schreiben
- Antwort abgeschnitten, kein JSON, Suche pausiert

## 8. Bekannte Mängel, beim Bau beheben

1. **Abgeschnittene Antwort:** St. Kilian ging verloren, weil das JSON mitten im Text endete (vermutlich Token-Limit). Ende erkennen und einmal wiederholen.
2. **Beschreibung:** Zwei von 17 enthielten in Lauf 1 etwas Unbelegtes. Jetzt wird jeder Satz einzeln geprüft. Im neuen Test fielen dabei 2 von 16 Sätzen weg, beide zu Unrecht.
3. **Der Alkoholvergleich steht bisher nur im Prompt,** nicht im Code.
4. **Die Phase fehlt im Zitat:** „Nutty, rich and oily“ belegt nicht, dass es um die Nase geht. Die Zwischenüberschrift gehört mit ins Zitat.
5. **„Keine Altersangabe“ geht mit jedem Zitat durch** die Codeprüfung, nur der Sinnprüfer schaut hin.
6. **Herstellerseiten sind zu locker erkannt:** Es genügt ein Wort des Namens in der Domain. Im Test traf das nur echte Hersteller, „metaxa-fans.com“ käme aber durch. Besser zusätzlich bestätigen und festhalten.
7. **Zitate mit „…“** dürfen heute aus entfernten Stellen stammen, und Kopfdaten der Seite zählen mit. Beides verbieten.
8. **Zweite Runde:** 39 von 128 Seitenaufrufen waren Wiederholungen derselben Seite.
9. **Sprache:** „im Midleton Distillery“, „ex-bourbon Fässern“, „8+ Monate“; Alter einmal „12 Jahre“ statt „12“.
10. **Alte Testergebnisse** mit fremden Zitaten sind gelöscht. Neue verfallen nach 3 Tagen.

## 9. Was du entscheiden musst

1. **Gilt „belegt oder ehrlich leer“ statt „alles gefüllt“?** Empfehlung: ja.
2. **Welche Aussagen zählen?** Empfehlung nach dem Test: Aussageart für alle Felder prüfen, die Seitenliste nur noch für Nase, Gaumen und Abgang. Siehe [Quellenregel](2027-01-01-quellenregel-aussagen-statt-seiten.md).
3. **10 Suchen je Person, 40 für alle?** Ja. Vorher einmal in der Console die echten Kosten vom 1. Januar ansehen: Das klärt, welcher der beiden Preise stimmt.
4. **Zitate auch für Gäste?** Entschieden: nein.
5. **Eigenes Feld „Fässer“?** Vorerst nein, sie stehen in der Beschreibung. Sie waren aber bei 22 von 23 Flaschen belegt.
6. **Ein weiterer Messlauf in Ticket 3 für höchstens 3 USD?** Ja, mit Fotos deiner Flaschen. Bisher verbraucht: 4,73 USD und 0,79 USD für den Quellentest (Obergrenze).
7. **Alte Artefakte löschen?** Erledigt.
8. **Ablauf?** Entschieden: automatisch, lesen, dann speichern. Offen sind die Einzelheiten in Abschnitt 3 und Ticket 5.

### Der stärkste Einwand

**Viel Technik für übersetzte Werbetexte.** Name, Stärke und oft das Alter stehen auf dem Etikett. Das Web bringt vor allem Geschmacksworte, und die stammen meist von Herstellern und Shops. Ein Link daneben wirkt glaubwürdiger, als er ist: Er beweist, dass es jemand schreibt, nicht dass es stimmt. Nach Ticket 2 aufzuhören und Notizen beim Tasting selbst zu schreiben, wäre einfacher und ehrlicher.

Ich empfehle das Nachschlagen trotzdem, weil leere Seiten dem Zweck der App widersprechen. Prüfe es aber selbst: Lies nach Ticket 3 zehn Flaschen. Würdest du sie Gästen nicht zeigen, hör dort auf.

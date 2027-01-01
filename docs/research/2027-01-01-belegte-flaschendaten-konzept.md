# Konzept: Jede Angabe mit Beleg

Stand 2027-01-01. Entscheidungsvorlage, in der App ist nichts davon gebaut. 1 USD = 0,91 EUR (Annahme), „ct“ sind US-Cent.

**Kurz gesagt:** Haiku kann es. In der Messung waren 90 % der Felder belegt, ohne ein falsches Land, Alter oder einen falschen Alkoholgehalt. „Ohne Ausnahme gefüllt“ geht nicht, „ohne Ausnahme belegt oder ehrlich leer“ schon. Weil die Suche fast eine Minute dauert, läuft sie erst nach dem Speichern und blockiert nichts. Kosten: wahrscheinlich 6 ct je Flasche, mit 40 Flaschen im Monat rund 3 €.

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

Dauer und Kosten gelten für echte Flaschen. Rechnet man die schnell abgelehnten erfundenen mit, sind es 45 und 43 s.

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
- Bei The Whisky Exchange beginnt der eigentliche Inhalt auf allen drei Seiten erst nach rund 39.000 Zeichen, davor steht nur das Menü. Gelesen hatten wir etwa 16.500.
- Die vier geprüften Herstellerseiten und Master of Malt verloren durch den Schnitt nichts Wichtiges.

Blockiert blieben im Test vor allem htfw.com und whisky-online.com. Wir umgehen keine Sperren.

**Was ein höheres Limit kostet:** Überall 30.000 Token würde Anfragen über die teure Grenze heben, grob 6 ct mehr je betroffener Anfrage. Besser: erste Runde wie bisher, **zweite Runde höchstens zwei Seiten mit je 25.000 Token.** Das bleibt unter 100.000 und kostet geschätzt 0,3 ct mehr. Die zweite Runde lief bei 18 von 23 Flaschen und öffnete bisher oft dieselben gekürzten Seiten erneut. Ob Haiku die längeren Seiten ebenso sauber auswertet, ist **nicht getestet**: Dort stehen auch Leserkommentare und Empfehlungen für andere Flaschen.

## 2. Ist „ohne Ausnahme“ erreichbar?

Nein. Lauf 1 ließ 18 Felder leer:

| Grund | Felder | was hilft |
| --- | --- | --- |
| Text stand hinter unserem Schnitt: Metaxa 12 (Nase, Gaumen, Abgang), Nikka (Land), Borders (Gaumen) | 5 | längere zweite Runde |
| Beschreibung enthielt einen unbelegten Satz | 2 | nur diesen Satz streichen |
| Zitat stand so nicht auf der Seite: Black Ram (Alter) | 1 | Etikett, dort steht es |
| Region nicht belegt | 7 | teils Etikett, sonst leer |
| Aberlour A'bunadh 75: Notizen nur von Lesern | 3 | späterer Versuch oder eigene Notiz |

Im besten Fall wären das 177 von 187, also **rund 95 %**. Das ist eine Schätzung, keine Messung. Ein späterer Versuch hilft manchmal: Slyrs kam in Lauf 2 von 9 auf 11 Felder, A'bunadh blieb bei 8. Den Rest kannst du selbst eintragen.

**„Nicht gefunden“ ist nicht „gibt es nicht“.** Die App unterscheidet:

- **Keine Altersangabe:** Das ist ein Ergebnis, kein Loch. 11 der 169 belegten Felder waren so. Ein Produktname ohne Alter ist aber ein schwacher Beleg; stärker ist, dass auf den Etikettfotos keines steht.
- **Keine einzelne Region:** nur wenn eine Quelle das trägt, etwa „Blend aus Yoichi und Miyagikyo“ bei Nikka, oder wenn du es einträgst.
- **Nicht gefunden:** alles andere. Die App behauptet dann nicht, es gäbe nichts.

## 3. Ablauf

1. **Foto.** Sonnet liest nur das Etikett, wie heute in wenigen Sekunden. Zu jedem Wert gehört der abgelesene Wortlaut.
2. **Prüfen und speichern.** Du korrigierst und speicherst sofort. Name und Alkoholgehalt sind damit von dir bestätigt, die Suche beginnt also mit den richtigen Angaben. Abgebrochene Scans kosten keine Suche.
3. **Nachschlagen.** Die Flaschenseite ist gleich da und zeigt: „Der Kellermeister schlägt nach, das dauert etwa eine Minute. Du kannst weitermachen.“
4. **Fertig.** Die Texte erscheinen mit „9 Angaben belegt · Quellen anzeigen“. Gefüllt werden nur leere Felder.

**Schließt du die App vorher,** ist die Flasche trotzdem gespeichert. Der Server arbeitet möglichst zu Ende, wie beim Tasting-Vorschlag. Ob Vercel das nach einem Verbindungsabbruch zulässt, ist nicht dokumentiert. Deshalb gilt: Ist eine Suche nach 3 Minuten nicht fertig, heißt sie „unterbrochen“. Beim nächsten Öffnen startet sie genau einmal neu, danach gibt es nur noch den Knopf.

| Weg | Urteil |
| --- | --- |
| Formular wartet | nein: fast eine Minute gesperrt |
| Suche läuft neben dem offenen Formular | nein: beim Speichern oder Schließen ist das bezahlte Ergebnis weg |
| Entwurf schon beim Scan speichern | nein: zweite Art von Flasche, verwaiste Entwürfe müssen aufgeräumt werden |
| Warteschlange oder anderer Dienst | nein: neuer Dienst für rund 40 Suchen im Monat |
| **Zustand an der gespeicherten Flasche** | **Empfehlung:** übersteht Schließen und Neustart, braucht nur drei Spalten |

Der Preis dafür: Gefundene Texte stehen auf der Flasche, bevor du sie gelesen hast. Dafür sind sie als „neu“ markiert, belegt und mit einem Tipp entfernbar.

## 4. Vertrauenskette

Den Ablauf steuert Code. Haiku darf vorschlagen, nicht entscheiden.

| Prüfung | fängt |
| --- | --- |
| Seite ist zugelassen | fremde Shops, KI-Portale, Foren ohne Ruf |
| Seite wurde in dieser Antwort geöffnet | erfundene Links, bloße Suchtreffer |
| Zitat steht wörtlich darauf | erfundene oder übersetzte Zitate |
| Zahl steht im Zitat | falsches Alter, falscher Alkoholgehalt |
| Alkoholgehalt passt zum Etikett | anderer Batch, alte Ausgabe |
| zweiter Haiku-Aufruf liest den Sinn | Stichworte und Sätze, die das Zitat nicht hergibt |

**Was keine Prüfung fängt:**

- Die Quelle selbst irrt, oder ihr Shoptext wurde von einer KI geschrieben. Das sieht man ihm nicht an.
- Eine Schwesterabfüllung mit gleichem Namen und gleicher Stärke.
- Ein Leserkommentar oder eine Empfehlung für eine andere Flasche auf einer guten Seite. Das verbietet nur der Prompt.
- Sonnet verliest sich am Etikett. Dagegen hilft dein Blick vor dem Speichern.
- Zwei Shops schreiben denselben Herstellertext ab. „Zwei Quellen“ heißt nicht zwei Meinungen.

## 5. „Quellen anzeigen“

Ein Blatt von unten, in der Reihenfolge der Flaschenseite. Ein Tipp auf den Link springt, wo der Browser es kann, direkt zum Zitat.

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
│  NASE                                │
│  Honig, getrocknete Früchte          │
│  ┃ „…“  myspirits.eu              ↗  │
│  ┃ „…“  banneke.com               ↗  │
├──────────────────────────────────────┤
│  ALTER                               │
│  Keine Altersangabe                  │
│  ▣ Auf dem Etikett steht keine       │
├──────────────────────────────────────┤
│  ABGANG                              │
│  Warm, lang                          │
│  ✎ Von dir eingetragen               │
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
- **Gäste** sehen dieselbe Ansicht, aber nur belegte Felder. „Nicht gefunden“, Widersprüche und „von früher“ sehen nur Mitglieder. Die gedruckte Karte bleibt ohne Quellen.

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

Spielerisch wird es über den Ton: „Der Kellermeister schlägt diesen Monat noch 7-mal für dich nach.“ 100 vorhandene Flaschen kosten einmalig rund 5,60 €, verteilt auf drei Monate.

## 7. Was sich ändert

**Code**

- Scan: `LabelPrompt` verlangt heute Modellwissen („what you know yourself“). Das entfällt, ebenso `FieldSource.ModelKnowledge`, die Markierung „Ergänzt“ und die Texte aus dem Scan. Auch „Leere Felder automatisch ausfüllen“ füllt heute aus Modellwissen und wird zum Nachschlagen.
- Neu: Port für das Nachschlagen neben `ILabelReader`, die Prüfkette als reiner Code, Endpunkt an der Flasche.
- `ClaudeMessages` nutzt ein Modell für alles; es braucht Modell und Zeitlimit je Aufruf (Scan 30 s, Nachschlagen insgesamt höchstens 150 s).
- An Haiku gehen nur Name und Etikettwerte, nie private Notiz, Nutzer- oder Schrankname.

**Kleinstes Datenmodell**

- `bottles`: `lookup_started_at`, `lookup_finished_at`, `lookup_attempts`. Daraus folgen „läuft“, „fertig“ und „unterbrochen“.
- `bottle_proofs`: Flasche, Feld, Nummer, Art (Etikett, Web, eigene Eingabe), Zitat, Adresse, abweichender Wert, Datum. Wird mit der Flasche gelöscht.
- Kein gemeinsamer Katalog, keine gespeicherten Seiten, kein Verlauf.
- Ändert jemand einen Wert, ersetzt „eigene Eingabe“ die alten Belege.

**Glossar:** _Lookup_ (Nachschlagen), _Proof_ (Beleg), _Lookup Allowance_ und _Lookup Budget_. _Autofill_ wird enger: nur, was die Fotos zeigen. Der Kellermeister ist nur UI-Text.

**Neues ADR „Jede Angabe braucht einen Beleg“**, es ändert:

- 0003: Websuche erlaubt; Texte erscheinen ohne Prüfung vor dem Speichern
- 0012: Belege gehören zum deutschen Ausgangstext
- 0015 und 0030: neue Zähler und Gesamtkosten
- 0020: Eval auch für das Nachschlagen

0023 bleibt (ein Scan für alle Fotos). 0029 bleibt: 40 Suchen zu je einer Minute brauchen selbst mit eigenem Container höchstens rund 9 von 360 GB-h im Monat. Bei der Durchsicht am 15.01. trotzdem ansehen.

**`docs/requirements.md`:** „from model knowledge only (no web search)“ wird zu „from the label; a web lookup adds the rest, each value with its source; what has no source stays empty“.

### Tickets

1. **Scan liest nur noch das Etikett.** Kein erfundener Text mehr, auch ohne Websuche. Test: Antwort-Parser, vorhandenes Autofill-Eval.
2. **Belege speichern und „Quellen anzeigen“** für Etikett, eigene Eingabe und „von früher“. Test: Aggregat, Endpunkt, Playwright auf Handybreite.
3. **Nachschlagen als Adapter mit Prüfkette und Eval,** noch ohne Knopf. Liefert die Entscheidung: mit Etikettfotos, langer zweiter Runde, neuen Flaschen.
4. **Nachschlagen nach dem Speichern** mit Zustand, Kontingent, ADR und Anforderungszeile. Test: unterbrochen, doppelt gestartet, gleichzeitig bearbeitet, Flasche inzwischen gelöscht, Budget leer.
5. **„Nachschlagen“ für vorhandene Flaschen** und als zweiter Versuch. Alte unbelegte Werte stehen neben dem Fund, du wählst.
6. **Quellen für Gäste.**

Nach Ticket 2 kann man aufhören und hat eine ehrliche App ohne Websuche.

**Dauerhaftes Eval** (von Hand gestartet, nie als PR-Prüfung): Fallliste, Liste der zugelassenen Seiten und die Auswertung, aber über den echten Adapter wie beim Tasting-Eval. Die Experiment-Skripte werden danach gelöscht. Bestanden heißt: keine erfundene Flasche, kein falscher Vergleichswert, mindestens 85 % belegt, kein Abbruch.

**Unit-Tests der Prüfkette,** ohne Claude:

- Domain ähnlich wie eine zugelassene; Unterdomain; Umlaute
- Seite nicht geöffnet, Fehlerseite, leere Seite, Weiterleitung
- Zitat mit anderer Typografie gilt, mit einem geänderten Wort nicht, mit Auslassung nicht
- „12“ passt nicht zu „112“ oder „12,5“; „zwölf“ passt
- Stärke auf Etikett und Seite weichen ab
- der Sinnprüfer darf kürzen, nie etwas Neues schreiben
- Antwort abgeschnitten, kein JSON, Suche pausiert

## 8. Bekannte Mängel, beim Bau beheben

1. **Abgeschnittene Antwort:** St. Kilian ging verloren, weil das JSON mitten im Text endete (vermutlich Token-Limit). Ende erkennen und einmal wiederholen.
2. **Beschreibung:** Zwei von 17 enthielten in Lauf 1 etwas Unbelegtes. Jeder Satz bekommt sein eigenes Zitat; was durchfällt, entfällt einzeln.
3. **Der Alkoholvergleich steht bisher nur im Prompt,** nicht im Code.
4. **Die Phase fehlt im Zitat:** „Nutty, rich and oily“ belegt nicht, dass es um die Nase geht. Die Zwischenüberschrift gehört mit ins Zitat.
5. **„Keine Altersangabe“ geht mit jedem Zitat durch** die Codeprüfung, nur der Sinnprüfer schaut hin.
6. **Herstellerseiten sind zu locker erkannt:** Es genügt ein Wort des Namens in der Domain. Im Test traf das nur echte Hersteller, „metaxa-fans.com“ käme aber durch. Besser zusätzlich bestätigen und festhalten.
7. **Zitate mit „…“** dürfen heute aus entfernten Stellen stammen, und Kopfdaten der Seite zählen mit. Beides verbieten.
8. **Zweite Runde:** 39 von 128 Seitenaufrufen waren Wiederholungen derselben Seite.
9. **Sprache:** „im Midleton Distillery“, „ex-bourbon Fässern“, „8+ Monate“; Alter einmal „12 Jahre“ statt „12“.
10. **App:** Das Formular speichert immer alle Felder. War es vor dem Fund geöffnet, löscht Speichern die neuen Texte wieder. Veraltete Speicherungen muss der Server ablehnen und das Formular Unberührtes nachladen.
11. **Alte Testergebnisse** mit fremden Zitaten liegen als neun Workflow-Artefakte bis Ende März/Anfang April öffentlich im Repository. Neue verfallen nach 3 Tagen.

## 9. Was du entscheiden musst

1. **Gilt „belegt oder ehrlich leer“ statt „alles gefüllt“?** Empfehlung: ja.
2. **Dürfen belegte Texte erscheinen, bevor du sie gelesen hast?** Ja, als „neu“ markiert.
3. **Welche Seiten sind seriös?** Die Liste (`eval/fact-check/trusted-sites.json`) hat Claude zusammengestellt. Empfehlung: durchsehen; Wikipedia nur für Hersteller, Land und Region; Leserkommentare nie.
4. **10 Suchen je Person, 40 für alle?** Ja. Vorher einmal in der Console die echten Kosten vom 1. Januar ansehen: Das klärt, welcher der beiden Preise stimmt.
5. **Zitate auch für Gäste?** Ja, kurz und mit Link. Die Karte ist öffentlich, und ob jedes Zitat rechtlich gedeckt ist, kann ich nicht verbindlich sagen.
6. **Eigenes Feld „Fässer“?** Vorerst nein, sie stehen in der Beschreibung. Sie waren aber bei 22 von 23 Flaschen belegt.
7. **Ein weiterer Messlauf in Ticket 3 für höchstens 3 USD?** Ja, mit Fotos deiner Flaschen. Von den 5 USD sind 4,73 verbraucht (Obergrenze).
8. **Alte Artefakte löschen?** Ja.

### Der stärkste Einwand

**Viel Technik für übersetzte Werbetexte.** Name, Stärke und oft das Alter stehen auf dem Etikett. Das Web bringt vor allem Geschmacksworte, und die stammen meist von Herstellern und Shops. Ein Link daneben wirkt glaubwürdiger, als er ist: Er beweist, dass es jemand schreibt, nicht dass es stimmt. Nach Ticket 2 aufzuhören und Notizen beim Tasting selbst zu schreiben, wäre einfacher und ehrlicher.

Ich empfehle das Nachschlagen trotzdem, weil leere Seiten dem Zweck der App widersprechen. Prüfe es aber selbst: Lies nach Ticket 3 zehn Flaschen. Würdest du sie Gästen nicht zeigen, hör dort auf.

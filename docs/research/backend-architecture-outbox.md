# Backend-Architektur: Event in der Transaktion oder über Outbox (recherchiert 2026-11-30)

Teil des [Backend-Architektur-Spickzettels](backend-architecture-cheat-sheet.md). Dort stehen die Markierungen (Suchauszug, nicht verifiziert, Eigene Einschätzung), der Quellenvorbehalt und die Übersicht aller Abschnitte.

## 7. Event in der Transaktion vs. Event über Outbox

Beide beantworten dieselbe Frage: **Läuft der Handler vor oder nach dem Commit?**

### In der Transaktion

```text
 BEGIN
   Cabinet löschen
   └─ Event CabinetDeleted
        └─ Handler: Bottles entfernen
 COMMIT            ← alles oder nichts
```

- Alles oder nichts. Scheitert der Handler, scheitert der Use Case.
- Sofort konsistent.
- Ein Call Stack, im Debugger durchgehbar.
- **Funktioniert nur, solange der Handler in derselben Datenbank arbeitet.**

Gegenbeispiel mit externer Wirkung:

```text
 BEGIN
   Owner anlegen
   └─ Handler: E-Mail senden      ✉ ist raus
 COMMIT  ✗ schlägt fehl           Owner existiert nicht, Mail schon
```

Quellen:

- Das E-Book: Events sammeln und „right before or right after committing the transaction“ verteilen (deferred dispatch). Vor dem Commit heißt: Die Nebenwirkungen gehören zur selben Transaktion. Das nennt es „the simplest approach when using EF Core and a relational database … valid in many business cases“. [E-Book, Domain Events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation.md)
- Jimmy Bogard, „A better domain events pattern“ (2014): „I want the side effects of a domain event to occur within the same logical transaction … Just before we commit our transaction, we dispatch our events to their respective handlers.“ https://lostechies.com/jimmybogard/2014/05/13/a-better-domain-events-pattern/
- Udi Dahan, „Domain Events – Salvation“ (2009): Handler laufen im selben Thread und in derselben Transaktion; blockierende Aufrufe wie SMTP oder Web Services dort vermeiden und stattdessen eine Einweg-Nachricht an etwas schicken, das diese Arbeit erledigt. https://udidahan.com/2009/06/14/domain-events-salvation/. Das E-Book lehnt seine statische Sofort-Auslösung ab, weil sie Tests und Debugging erschwert.

### Über die Outbox

```text
 Schritt 1: im Use Case                Schritt 2: danach, mit Wiederholung
 ┌──────────────────────────┐          ┌─────────────────────────────────┐
 │ BEGIN                    │          │ Zeile lesen                     │
 │   Owner anlegen          │          │ Handler: E-Mail senden          │
 │   Outbox-Zeile schreiben │          │ Zeile als erledigt markieren    │
 │ COMMIT                   │          │ Fehler? → später noch einmal    │
 └──────────────────────────┘          └─────────────────────────────────┘
```

- Der Use Case hängt nicht vom Handler ab. Die Mail kann scheitern, der Owner existiert trotzdem.
- **Eventual Consistency:** Die Reaktion kommt etwas später.
- **At-least-once:** Ein Absturz zwischen „gesendet“ und „markiert“ führt zur Wiederholung. Handler müssen idempotent sein.
- Schwerer zu debuggen: kein gemeinsamer Call Stack, Wiederholungen, vergiftete Einträge.

### Vergleich

|  | In der Transaktion | Über Outbox |
| --- | --- | --- |
| Zeitpunkt | vor dem Commit | nach dem Commit |
| Fehler im Handler | Use Case scheitert | Use Case steht, Handler wird wiederholt |
| Konsistenz | sofort | etwas später |
| Erlaubte Arbeit | nur dieselbe Datenbank | alles, auch extern und langsam |
| Handler idempotent? | nicht nötig | zwingend |
| Zusätzliche Teile | Dispatcher | Tabelle, Abarbeiter, Retry, Aufräumen, Alarm |
| Debugging | ein Call Stack | verteilt über Zeit |

**Faustregel:** „Soll ein Fehler in der Reaktion den Use Case verhindern?“ Ja → in der Transaktion. Nein → Outbox. (Eigene Einschätzung; das E-Book formuliert dieselbe Weiche als „same transaction or … different transactions“.)

### Ist die Outbox ein Hack?

Nein. Sie ist ein etabliertes Muster mit eigenem Namen: **Transactional Outbox**.

Das Problem dahinter heißt **Dual Write**: Zwei Systeme sollen sich gemeinsam ändern, es gibt aber keine gemeinsame Transaktion.

```text
 Reihenfolge 1: erst DB, dann extern        Reihenfolge 2: erst extern, dann DB
   COMMIT  ✓                                  Mail senden  ✓
   ── Absturz ──                              ── Absturz ──
   Mail senden  ✗                             COMMIT  ✗
   → Daten da, Wirkung fehlt                  → Wirkung da, Daten fehlen
```

NServiceBus nennt die beiden Fehlerbilder „zombie record“ und „ghost message“. [NServiceBus, Outbox](https://raw.githubusercontent.com/Particular/docs.particular.net/master/nservicebus/outbox/index.md)

Wer das Muster beschreibt:

| Quelle | Was sie sagt | Status |
| --- | --- | --- |
| Chris Richardson, „Pattern: Transactional outbox“, https://microservices.io/patterns/data/transactional-outbox.html | Problem: „How to atomically update the database and send messages to a message broker?“ „2PC is not an option.“ Nutzen: Nachrichten gehen genau dann raus, wenn die Transaktion committet, und in der gesendeten Reihenfolge. Haken: Das Relay „might publish a message more than once“, Konsumenten müssen idempotent sein | Volltext |
| Microsoft, [E-Book, Integration Events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/multi-container-microservice-net-applications/subscribe-events.md) | Outbox als „transactional table to store the integration events (extending the local transaction)“. Nennt drei Wege: volles Event Sourcing, Transaction Log Mining, Outbox | Volltext |
| Microsoft, Azure Architecture Center, „Transactional Outbox pattern with Azure Cosmos DB“, https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos | Business-Objekt und Events in derselben Transaktion speichern; ein Worker liest die Outbox, veröffentlicht und markiert. In einer relationalen Datenbank „straightforward“; aufwendig wird der Erhalt der Reihenfolge. Zustellung „at-least-once“, Konsumenten müssen idempotent sein | Volltext |
| AWS Prescriptive Guidance, „Transactional outbox pattern“, https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html | Löst das „dual write operations issue“. Zu beachten: doppelte Nachrichten (Konsument idempotent machen) und die Reihenfolge der Benachrichtigungen | Volltext |
| Debezium-Blog, [„Reliable Microservices Data Exchange With the Outbox Pattern“](https://raw.githubusercontent.com/debezium/debezium.github.io/develop/_posts/2019-02-19-reliable-microservices-data-exchange-with-the-outbox-pattern.adoc) | Abschnitt „The Issue of Dual Writes“; die Event-Id dient Konsumenten zum Erkennen von Duplikaten | Volltext |

Fertige Implementierungen (jeweils die eigene Doku des Projekts):

| Projekt | Beleg | Lizenz, Stand 2026-11-30 |
| --- | --- | --- |
| NServiceBus | [Outbox-Doku](https://raw.githubusercontent.com/Particular/docs.particular.net/master/nservicebus/outbox/index.md): „simulates an atomic transaction“, dedupliziert eingehende Nachrichten über die `MessageId` | Reciprocal Public License 1.5 oder kommerzielle Lizenz von Particular ([LICENSE.md](https://raw.githubusercontent.com/Particular/NServiceBus/master/LICENSE.md)) |
| MassTransit | [Sample-Outbox](https://raw.githubusercontent.com/MassTransit/Sample-Outbox/master/README.md): Outbox plus Zustelldienst als Hosted Service, Inbox „for idempotent message delivery“. Doku-Seite https://masstransit.io/documentation/patterns/transactional-outbox nicht verifiziert (`masstransit.io` nicht erreichbar) | v9 kommerziell, v8 Apache-2.0 (siehe Abschnitt 9) |
| Wolverine | [Durable Messaging](https://raw.githubusercontent.com/JasperFx/wolverine/main/docs/guide/durability/index.md): Inbox und Outbox in der Anwendungsdatenbank; „This is still at-least-once messaging.“ | MIT |
| CAP | [README](https://raw.githubusercontent.com/dotnetcore/CAP/master/README.md): „CAP implements the Outbox Pattern“ über eine lokale Nachrichtentabelle | MIT |
| Debezium Outbox Event Router | [Doku](https://raw.githubusercontent.com/debezium/debezium/main/documentation/modules/ROOT/pages/transformations/outbox-event-router.adoc): liest die Outbox-Tabelle über Change Data Capture | Apache-2.0 |

Ältere Wurzel: Pat Helland, „Life beyond Distributed Transactions: an Apostate's Opinion“ (CIDR 2007). Hellands eigenes Abstract: Entwickler bauen große skalierbare Anwendungen nicht auf verteilten Transaktionen, weil „the performance costs and fragility make them impractical“. Das Papier benennt die Muster, die stattdessen genutzt werden: fein geschnittene Datenstücke und Nachrichten zwischen ihnen. [Abstract in Hellands Blog](https://learn.microsoft.com/en-us/archive/blogs/pathelland/presentation-of-life-beyond-distributed-transactions-an-apostates-opinion-at-teched-emea-at-barcelona). Das Papier selbst war nicht lesbar (`queue.acm.org` 403, `cidrdb.org` keine Verbindung). Dass es mindestens-einmal-Zustellung und Idempotenz behandelt und das Wort „Outbox“ nicht benutzt, ist deshalb nicht verifiziert.

Alternativen:

| Alternative | Haken |
| --- | --- |
| Two-Phase Commit (verteilte Transaktion) | Die Gegenseite muss es unterstützen. Ein Mailserver oder eine fremde HTTP-API tut das nicht. Das E-Book rät in Microservice-Architekturen davon ab |
| Hoffen, dass nichts abstürzt | Funktioniert, bis es nicht funktioniert. Der Fehler ist selten und unsichtbar |
| Event Sourcing | Gleiche Kernidee: erst aufschreiben, dann handeln. Das E-Book nennt es für dieses Problem „one of the best approaches, if not _the_ best“, verlangt aber einen Umbau des ganzen Systems |

Ehrliche Nachteile der Outbox:

- **At-least-once:** Duplikate sind normal, nicht die Ausnahme. NServiceBus: Die Outbox „is _expected_ to generate duplicate messages from time to time“.
- **Reihenfolge:** Richardson, AWS und Azure verlangen, dass die Reihenfolge erhalten bleibt. Das kostet Aufwand. Realistisch ist sie pro Aggregat verlässlich, nicht global. (Letzter Satz: Eigene Einschätzung)
- **Verzögerung:** Die Reaktion kommt später; Tests und UI müssen damit umgehen.
- **Betrieb:** Aufräumen alter Zeilen. Vergiftete Einträge brauchen eine Behandlung und einen Alarm. (Eigene Einschätzung)

Bei unumkehrbaren externen Wirkungen (Zahlung abbuchen, Befehl an eine Maschine) reicht Idempotenz im eigenen Handler nicht. Die Gegenseite muss Duplikate erkennen, etwa über einen mitgeschickten Schlüssel. (Eigene Einschätzung)

## Quellen

Status: **V** = Volltext gelesen am 2026-11-30, **S** = nur Suchauszug der Originalseite, **N** = nicht verifiziert (Grund siehe Quellenvorbehalt).

### Outbox

| Quelle | Stützt | Status |
| --- | --- | --- |
| [E-Book, Integration Events / Atomarität](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/multi-container-microservice-net-applications/subscribe-events.md) | Outbox, Alternativen ES und Log Mining, gegen verteilte Transaktionen | V |
| Chris Richardson, „Pattern: Transactional outbox“, https://microservices.io/patterns/data/transactional-outbox.html | Muster und Name, Nutzen und Haken | V |
| AWS Prescriptive Guidance, „Transactional outbox pattern“, https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/transactional-outbox.html | Dual Write, Duplikate, Idempotenz, Reihenfolge | V |
| Microsoft, Azure Architecture Center, Transactional Outbox mit Cosmos DB, https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos | Muster bei Microsoft, at-least-once | V |
| [NServiceBus, Outbox](https://raw.githubusercontent.com/Particular/docs.particular.net/master/nservicebus/outbox/index.md) (Seite: https://docs.particular.net/nservicebus/outbox/) | Zombie Record, Ghost Message, erwartete Duplikate | V |
| [Wolverine, Durable Messaging](https://raw.githubusercontent.com/JasperFx/wolverine/main/docs/guide/durability/index.md) | Outbox-Implementierung, at-least-once | V |
| [CAP, README](https://raw.githubusercontent.com/dotnetcore/CAP/master/README.md) | Outbox-Implementierung | V |
| [Debezium, Outbox Event Router](https://raw.githubusercontent.com/debezium/debezium/main/documentation/modules/ROOT/pages/transformations/outbox-event-router.adoc) und [Blogpost 2019](https://raw.githubusercontent.com/debezium/debezium.github.io/develop/_posts/2019-02-19-reliable-microservices-data-exchange-with-the-outbox-pattern.adoc) | Outbox über CDC, Dual Writes | V |
| MassTransit, [Sample-Outbox README](https://raw.githubusercontent.com/MassTransit/Sample-Outbox/master/README.md); Doku https://masstransit.io/documentation/patterns/transactional-outbox | Outbox-Implementierung | README V; Doku N (Host nicht erreichbar) |
| Pat Helland, „Life beyond Distributed Transactions“ (CIDR 2007; ACM Queue 2016), https://queue.acm.org/detail.cfm?id=3025012 | ältere Wurzel: ohne verteilte Transaktionen auskommen | Abstract V (Hellands Blog); Papier N (403) |

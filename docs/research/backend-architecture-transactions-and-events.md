# Backend-Architektur: Commit, Transaktion und Aufruf oder Event (recherchiert 2026-11-30)

Teil des [Backend-Architektur-Spickzettels](backend-architecture-cheat-sheet.md). Dort stehen die Markierungen (Suchauszug, nicht verifiziert, Eigene Einschätzung), der Quellenvorbehalt und die Übersicht aller Abschnitte.

## 5. Commit und Transaktion

### SaveChanges ist nicht dasselbe wie Commit

| Aufruf | Was passiert | Quelle |
| --- | --- | --- |
| `SaveChanges` ohne eigene Transaktion | Alle Änderungen dieses Aufrufs laufen in einer Transaktion. Scheitert eine, wird alles zurückgerollt. `SaveChanges` ist hier Schreiben _und_ Commit | [EF Core, Transactions](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/transactions.md) |
| `BeginTransaction` … `SaveChanges` … `Commit` | `SaveChanges` schreibt nur. Erst `Commit` macht es endgültig. Mehrere `SaveChanges` und Queries teilen sich die Transaktion | ebenda |
| `SaveChanges` in laufender Transaktion | EF setzt vorher einen Savepoint und rollt bei Fehler dorthin zurück | ebenda |
| `ExecuteUpdate` / `ExecuteDelete` | Das SQL geht **sofort** an die Datenbank. Es wartet nicht auf `SaveChanges` und kennt den Change Tracker nicht. Es startet **keine** Transaktion von sich aus | [EF Core, ExecuteUpdate and ExecuteDelete](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/execute-insert-update-delete.md) |

Folgen aus den EF-Core-Docs:

- Zwei `ExecuteUpdate`, eine Query und ein `SaveChanges` hintereinander sind ohne explizite Transaktion vier Transaktionen.
- `ExecuteUpdate`/`ExecuteDelete` prüfen keinen Concurrency Token.
- Die Docs raten, getrackte Änderungen und `ExecuteUpdate`/`ExecuteDelete` nicht zu mischen.
- Manuelle Transaktionen vertragen sich nicht mit automatisch wiederholenden Execution Strategies (`EnableRetryOnFailure`). Dann muss der ganze Block in eine Execution Strategy.
- Details: Standard ist `AutoTransactionBehavior.WhenNeeded`. Für ein einzelnes Statement öffnet EF keine explizite Transaktion, weil die Datenbank es ohnehin atomar ausführt.

### Die Regel

> **Ein Commit pro schreibendem API-Aufruf. Keiner pro lesendem.**

- Der `DbContext` ist die Unit of Work. Die EF-Docs: Eine Instanz „is designed to be used for a _single_ unit-of-work“. [EF Core, DbContext Lifetime](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/dbcontext-configuration/index.md)
- Fowler, zitiert in den EF-Docs: „A Unit of Work keeps track of everything you do during a business transaction that can affect the database. When you're done, it figures out everything that needs to be done to alter the database as a result of your work.“ https://www.martinfowler.com/eaaCatalog/unitOfWork.html
- Die EF-Docs: „In many web applications, each HTTP request corresponds to a single unit-of-work.“ `AddDbContext` registriert den Kontext deshalb standardmäßig als _scoped_, also einen pro Request.
- Dieselben Docs räumen ein: Eine Anwendung „may need to perform multiple units-of-work“ in einem Request. Die Regel ist ein Default, kein Gesetz.
- **Repositories rufen nie `SaveChanges` auf.** Sonst entscheidet nicht mehr der Use Case, wo die Transaktion endet. (Eigene Einschätzung. eShop macht es so; die Clean-Architecture-Vorlage von ardalis lässt das Repository selbst speichern, siehe `dotnet-persistence-and-repositories.md`.)

### Wo der Commit steht

|  | Explizit im Application Service | Automatisch in Middleware oder Filter |
| --- | --- | --- |
| Sichtbarkeit | Man liest im Use Case, wo committet wird | Unsichtbar, man muss die Konvention kennen |
| Vergessen möglich | Ja (ein Test fängt es) | Nein |
| Ausnahmen (zwei Commits) | Einfach: zweiter Aufruf | Umständlich: Automatik umgehen |
| Fehler nach dem Commit | Service kann reagieren | Antwort ist evtl. schon gebaut |
| Lesende Aufrufe | committen nichts | brauchen eine Unterscheidung |

(Eigene Einschätzung. Explizit ist lesbarer, solange ein Use Case genau eine Stelle dafür hat.)

### Begründete Ausnahmen

| Situation | Warum mehr als ein Commit |
| --- | --- |
| Externer Aufruf mitten im Use Case | Keine Transaktion über einen langsamen HTTP-Aufruf offen halten. Zwei Commits mit gültigem Zwischenzustand („angefordert“ → „bestätigt“) |
| Outbox-Handler | Jeder Handler hat seine eigene Transaktion |
| Etwas muss einen Rollback überleben | Zähler für fehlgeschlagene Logins |
| Stapelverarbeitung | In Häppchen committen, damit Sperren kurz bleiben |

**Jede Ausnahme kostet dasselbe:** Der Zustand zwischen den Commits muss als gültiger Zustand entworfen sein. Ein Absturz kann genau dort passieren. (Eigene Einschätzung)

### Nachtrag: gleichzeitige Änderungen

- EF Core kennt **Optimistic Concurrency** über einen Concurrency Token. Beim `UPDATE` steht der alte Tokenwert in der `WHERE`-Klausel. Trifft das Update null Zeilen, wirft `SaveChanges` eine `DbUpdateConcurrencyException`. [EF Core, Concurrency](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/concurrency.md)
- SQL Server hat dafür `rowversion`. Für andere Datenbanken verweisen die Docs auf den Provider.
- **PostgreSQL/Npgsql:** Eine `uint`-Property mit `IsRowVersion()` oder `[Timestamp]` wird auf die Systemspalte `xmin` gelegt. Der Quelltext des Providers sagt: „maps these to the PostgreSQL internal "xmin" column, which changes every time the row is modified“. [Npgsql-Provider, Konvention](https://raw.githubusercontent.com/npgsql/efcore.pg/main/src/EFCore.PG/Metadata/Conventions/NpgsqlPostgresModelFinalizingConvention.cs). Die Doku bestätigt es: `xmin` „holds the ID of the latest updating transaction“. https://www.npgsql.org/efcore/modeling/concurrency.html. `UseXminAsConcurrencyToken` ist seit 7.0 veraltet ([Release Notes 7.0](https://www.npgsql.org/efcore/release-notes/7.0.html)).

## 6. Etwas muss außerhalb des eigenen Aggregats passieren: drei Varianten

Beispiel: **Ein Cabinet wird gelöscht, seine Bottles müssen weg.**

### Variante A: direkter Aufruf

```text
 Cabinets.Delete ──ruft──► Bottles.RemoveAllIn(cabinetId)

 Problem, wenn Bottles schon von Cabinets abhängt:

   Cabinets ───────► Bottles
       ▲                │
       └────────────────┘        Zyklus
```

- Gut lesbar: Man sieht im Use Case, was passiert.
- Erzeugt einen Zyklus, wenn das andere Feature bereits von diesem abhängt.

### Variante B: Domain Event

```text
 Cabinets.Delete ──erzeugt──► CabinetDeleted
                                    ▲
                                    │ reagiert
                         Bottles: Handler

   Cabinets ◄─────── Bottles      Abhängigkeit umgedreht, kein Zyklus
```

- Der Auslöser kennt den Reagierenden nicht.
- Der Ablauf wird implizit: Im Use Case steht nicht mehr, dass Bottles verschwinden.

### Variante C: Orchestrator über beiden

```text
            CabinetRemoval (Orchestrator)
              │                    │
              ▼                    ▼
        Cabinets.Delete      Bottles.RemoveAllIn

   Cabinets      Bottles          keiner kennt den anderen
```

- Der Ablauf ist sichtbar und es gibt keinen Zyklus.
- Kostet eine zusätzliche Klasse, und jemand muss wissen, dass sie der Einstieg ist.

### Vergleich

|  | A: direkter Aufruf | B: Event | C: Orchestrator |
| --- | --- | --- | --- |
| Lesbarkeit des Ablaufs | hoch | niedrig | hoch |
| Kopplung | Auslöser kennt Ziel | Ziel kennt Auslöser | beide kennen sich nicht |
| Zyklusgefahr | ja | nein | nein |
| Kosten | keine | Dispatcher, Handler, Suche nach „wer reagiert?“ | eine Klasse mehr |
| Neue Reaktion hinzufügen | Auslöser ändern | Handler ergänzen | Orchestrator ändern |

### Die Kritik an Events, belegt

Martin Fowler, „What do you mean by ‚Event-Driven‘?“ (7. Februar 2017), https://martinfowler.com/articles/201701-event-driven.html:

- Event Notification „implies a low level of coupling, and is pretty simple to set up“.
- Problematisch wird es, wenn ein fachlicher Ablauf über mehrere Notifications läuft: „it can be hard to see such a flow as it's not explicit in any program text. Often the only way to figure out this flow is from monitoring a live system.“ Das erschwert Debugging und Änderungen.
- Die Gefahr: Man baut leicht schön entkoppelte Systeme, „without realizing that you're losing sight of that larger-scale flow“.
- Sein Fazit: „The pattern is still very useful, but you have to be careful of the trap.“

Die Gegenseite: Microsoft sieht gerade in Domain Events den Vorteil, dass „side effects can be expressed explicitly“. [E-Book, Domain Events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation.md). Beides stimmt: Das Event macht die Tatsache explizit, die Reaktion darauf implizit. (Eigene Einschätzung)

### Warum die Kafka-Analogie hinkt (Eigene Einschätzung)

Logische Herleitung, keine Quelle.

```text
 Microservices                              Monolith
 ┌─────────┐   Broker   ┌─────────┐        ┌───────────────────────────────┐
 │ Dienst A│──►[████]──►│ Dienst B│        │ Feature A ──Event──► Feature B│
 └─────────┘            └─────────┘        └───────────────────────────────┘
  eigenes Deployment, eigenes Team,         ein Prozess, ein Deployment,
  fällt unabhängig aus                      fällt gemeinsam aus
```

| Was ein Broker zwischen Diensten kauft | Gibt es das im selben Prozess? |
| --- | --- |
| Unabhängiges Deployment | nein |
| Team-Autonomie | nein |
| Fehlerisolation (B ist down, A läuft weiter) | nein |
| Puffern und Wiederholen (Replay) | nein, außer mit Outbox |
| Abhängigkeitsrichtung umdrehen | **ja** |
| Reaktionen ergänzen, ohne den Auslöser anzufassen | **ja** |

Im Monolithen bleiben zwei Nutzen. Die Kosten, der implizite Ablauf, bleiben vollständig.

### Der Handler-Lösch-Test (Eigene Einschätzung)

Die zugrunde liegende Unterscheidung ist etabliert. Hohpe und Woolf, _Enterprise Integration Patterns_ (2003):

- **Command Message:** „Use a Command Message to reliably invoke a procedure in another application.“ https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html
- **Event Message:** „Use an Event Message for reliable, asynchronous event notification between applications.“ https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html
- Bogard stützt den Test: „If I cared enough to have the side effects occur, I would instead just couple myself directly to that other service as an argument to my domain's method.“ https://lostechies.com/jimmybogard/2014/05/13/a-better-domain-events-pattern/

Ein Command sagt „tu das“, der Sender braucht das Ergebnis. Ein Event sagt „das ist passiert“, dem Sender ist die Reaktion egal. Der Test macht daraus eine Frage:

> **Wenn ich den Handler lösche: Ist der Use Case dann noch korrekt?**
>
> - **Nein** → Es ist ein Command. Er gehört zum Use Case. Sichtbar machen.
> - **Ja** → Es ist ein echtes Event.

| Auslöser → Reaktion | Use Case ohne Handler korrekt? | Also |
| --- | --- | --- |
| Cabinet gelöscht → Bottles entfernen | nein, verwaiste Bottles | Command, Teil des Use Case |
| Bottle ausgetrunken → Statistik zählen _(erfunden)_ | ja | Event |
| Owner registriert → Willkommens-E-Mail _(erfunden)_ | ja | Event, extern → Outbox |
| Bottle hinzugefügt → prüfen, ob das Cabinet voll ist _(erfunden)_ | nein, die Prüfung ist die Regel | gehört in den Use Case |

### Entscheidungsbaum (Eigene Einschätzung)

```text
Muss etwas außerhalb des eigenen Aggregats passieren?
├─ Nein → Application Service + Aggregat, fertig
└─ Ja
   ├─ Gehört es zwingend zum Use Case?
   │    ├─ Ja, Aufruf erzeugt keinen Zyklus → direkt aufrufen
   │    └─ Ja, aber Zyklus → Event oder Orchestrator
   └─ Optionaler Zusatz?
        ├─ Reine DB-Arbeit → Event in der Transaktion
        └─ Extern oder langsam → Event über Outbox
```

| Situation | Mittel |
| --- | --- |
| Alles liegt im eigenen Aggregat | Application Service + Aggregat |
| Zwingender Teil des Use Case, kein Zyklus | direkter Aufruf |
| Zwingender Teil des Use Case, Aufruf ergäbe Zyklus | Event in der Transaktion oder Orchestrator |
| Optionale Reaktion, nur Datenbankarbeit | Event in der Transaktion |
| Optionale Reaktion, extern oder langsam | Event über Outbox |

**Default (Eigene Einschätzung):** Der direkte Aufruf ist der Normalfall, das Event die begründete Ausnahme. Entkopplung ist kein Wert an sich. Sie kostet Nachvollziehbarkeit.

Gegenposition: Das E-Book empfiehlt Domain Events ausdrücklich als „preferred way to trigger side effects across multiple aggregates within the same domain“.

## Quellen

Status: **V** = Volltext gelesen am 2026-11-30, **S** = nur Suchauszug der Originalseite, **N** = nicht verifiziert (Grund siehe Quellenvorbehalt).

### Transaktion und EF Core

| Quelle | Stützt | Status |
| --- | --- | --- |
| [EF Core, Using Transactions](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/transactions.md) (Seite: https://learn.microsoft.com/en-us/ef/core/saving/transactions) | SaveChanges und Transaktion, Savepoints, Execution Strategies | V |
| [EF Core, ExecuteUpdate and ExecuteDelete](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/execute-insert-update-delete.md) | sofortige Ausführung, keine implizite Transaktion | V |
| [EF Core, DbContext Lifetime](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/dbcontext-configuration/index.md) | DbContext als Unit of Work, scoped pro Request | V |
| [EF Core, Handling Concurrency Conflicts](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/concurrency.md) | Concurrency Token, `DbUpdateConcurrencyException` | V |
| Martin Fowler, PoEAA „Unit of Work“, https://www.martinfowler.com/eaaCatalog/unitOfWork.html | Definition | V |
| [Npgsql EF Core Provider, Quelltext der Konvention](https://raw.githubusercontent.com/npgsql/efcore.pg/main/src/EFCore.PG/Metadata/Conventions/NpgsqlPostgresModelFinalizingConvention.cs); Doku https://www.npgsql.org/efcore/modeling/concurrency.html | `xmin` als Concurrency Token | V |

### Events

| Quelle | Stützt | Status |
| --- | --- | --- |
| [E-Book, Domain events: design and implementation](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation.md) | Deferred Dispatch, vor/nach Commit, Kontroverse eine Transaktion vs. Eventual Consistency | V |
| Martin Fowler, „What do you mean by ‚Event-Driven‘?“ (2017), https://martinfowler.com/articles/201701-event-driven.html | Risiko: Ablauf steht in keinem Programmtext, Gesamtablauf geht verloren | V |
| Hohpe/Woolf, _Enterprise Integration Patterns_ (2003), https://www.enterpriseintegrationpatterns.com/patterns/messaging/CommandMessage.html, https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventMessage.html | Command Message vs. Event Message | V |
| Udi Dahan, „Domain Events – Salvation“ (2009), https://udidahan.com/2009/06/14/domain-events-salvation/ | Handler im selben Thread und derselben Transaktion | V |
| Jimmy Bogard, „A better domain events pattern“ (2014), https://lostechies.com/jimmybogard/2014/05/13/a-better-domain-events-pattern/ | Dispatch kurz vor dem Commit; zwingende Nebenwirkung lieber direkt koppeln | V |

# Backend-Architektur-Spickzettel: ASP.NET Core, eine Datenbank, REST (recherchiert 2026-11-30)

Frage: Nach welchen Regeln entscheidet man in einem ASP.NET-Core-Backend mit einer Datenbank und einer REST-API, wohin Logik gehört, wann committet wird, wann ein Event statt eines Aufrufs passt, und wann Outbox, Event Sourcing oder eine Workflow Engine ihren Preis wert sind?

Dies ist ein Nachschlagewerk für Konzepte und Abwägungen. Es beschreibt keinen Code. Die Beispiele nutzen Cabinet, Bottle und Owner, weil die Begriffe bekannt sind. Die Beispielregeln sind zur Anschauung gewählt und teils erfunden.

**Quellenvorbehalt.** Das Netzwerk dieser Sitzung erreichte nur `raw.githubusercontent.com` und `api.nuget.org`. Nicht abrufbar waren unter anderem `martinfowler.com`, `learn.microsoft.com`, `microservices.io`, `enterpriseintegrationpatterns.com`, `udidahan.com`, `jimmybogard.com`, `lostechies.com`, `dddcommunity.org`, `enterprisecraftsmanship.com`, `blog.cleancoder.com`, `docs.aws.amazon.com`, `docs.temporal.io`, `martendb.io`, `npgsql.org`, `queue.acm.org` und `leanpub.com`. Im Volltext gelesen wurden deshalb die Markdown-Quellen der Dokumentationen auf GitHub (Microsoft-E-Book, EF Core, Temporal, Marten, Wolverine, NServiceBus, Debezium, Durable Task Framework, CAP, Elsa) und die Paket-Metadaten auf NuGet. Ob die Links auf die nicht abrufbaren Seiten noch auflösen, konnte nicht geprüft werden.

## Übersicht

Die Abschnittsnummern laufen über alle Dateien durch. Ein Verweis wie „§6“ oder „siehe Abschnitt 3“ meint diese Tabelle.

| Abschnitt | Datei |
| --- | --- |
| 1. Wie man dieses Dokument liest, 2. Die drei Quellen der Begriffe | diese Datei |
| 3. DDD-Bausteine, 4. Application Service vs. Rich Domain Model | [backend-architecture-domain-model.md](backend-architecture-domain-model.md) |
| 5. Commit und Transaktion, 6. Direkter Aufruf, Event oder Orchestrator | [backend-architecture-transactions-and-events.md](backend-architecture-transactions-and-events.md) |
| 7. Event in der Transaktion vs. Event über Outbox | [backend-architecture-outbox.md](backend-architecture-outbox.md) |
| 8. Event Sourcing, 9. Workflow Engines | [backend-architecture-event-sourcing-and-workflows.md](backend-architecture-event-sourcing-and-workflows.md) |
| 10. Tests: Unit oder Integration?, 11. Der Sweet Spot auf einer Seite | diese Datei |

## 1. Wie man dieses Dokument liest und woher das Wissen kommt

**Es gibt keinen empirischen Beweis für eine „beste“ Architektur.** Niemand hat dasselbe System mehrfach gebaut und verglichen. Was es gibt: benannte Bausteine mit bekannten Kosten, und Erfahrungsberichte von Leuten, die viele Systeme gesehen haben.

- Die **Bausteine** (Aggregat, Outbox, Unit of Work, …) sind belegt. Jeder hat eine Quelle.
- Die **Gewichtung** zwischen ihnen (wann welcher Baustein, was ist der Default) ist Urteil. Sie ist hier als solches markiert.

Markierungen:

| Markierung | Bedeutung |
| --- | --- |
| _(keine)_ | Primärquelle im Volltext gelesen, Link steht dabei |
| „zitiert im E-Book“ | wörtliches Zitat aus zweiter Hand: Microsoft zitiert den Autor, Microsofts Text wurde im Volltext gelesen |
| **(Suchauszug)** | Originalseite nicht abrufbar; nur ein Suchmaschinen-Auszug der Originalseite stützt die Aussage. Vor einer wichtigen Entscheidung nachlesen |
| **(nicht verifiziert)** | weder Volltext noch Auszug gesehen; Aussage aus dem Gedächtnis oder nur aus Sekundärquellen |
| **Eigene Einschätzung** | Interpretation oder Synthese aus dem Gespräch, keine Quelle sagt das so |

Gegenstimmen, die man kennen sollte:

- **Jimmy Bogard braucht keine Repositories.** Zitiert im E-Book: „I'm really not a fan of repositories, mainly because they hide the important details of the underlying persistence mechanism.“ Microsoft selbst folgert: Repositories „might be useful, but they are not critical for your DDD design“. [E-Book, Persistenzschicht](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design.md)
- **Bogard schneidet nach Features statt nach Schichten** (Vertical Slice Architecture): Kopplung entlang eines Slice, wenig Kopplung zwischen Slices. https://www.jimmybogard.com/vertical-slice-architecture/ (Suchauszug)
- **Microsoft hält DDD für einfache CRUD-Services für zu viel.** „DDD approaches should be applied only if you are implementing complex microservices with significant business rules. Simpler responsibilities, like a CRUD service, can be managed with simpler approaches.“ [E-Book, DDD-orientierter Microservice](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice.md)
- **Kein Konsens, ob Domain Events vor oder nach dem Commit laufen.** Das E-Book nennt die Frage „a controversial one“ und sagt: „both approaches (single atomic transaction and eventual consistency) can be right“. [E-Book, Domain Events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation.md)

## 2. Die drei Quellen der Begriffe

| Quelle | Liefert | Merksatz |
| --- | --- | --- |
| Martin Fowler: _Patterns of Enterprise Application Architecture_ (2002), Muster „Domain Model“; Bliki „AnemicDomainModel“ (2003, Jahr nicht verifiziert) | die **Idee**: Daten und Verhalten gehören ins selbe Objekt | Rich Model = das Objekt entscheidet selbst |
| Eric Evans: _Domain-Driven Design_ (2003) | die **Bausteine**: Entity, Value Object, Aggregate, Repository, Domain Service, Ubiquitous Language, Bounded Context | DDD = Vokabular für das Modell |
| Robert C. Martin: Blogpost „The Clean Architecture“ (2012), Buch _Clean Architecture_ (2017, nicht verifiziert) | den **Ort**: Abhängigkeiten zeigen nach innen, die Domäne kennt keine Infrastruktur | Clean Architecture = wo die Bausteine wohnen |
| John Ousterhout: _A Philosophy of Software Design_ (2018), Kapitel „Modules Should Be Deep“ (nicht verifiziert) | **tiefe Module**: kleine Schnittstelle, viel Funktion dahinter | Maßstab für die Schnittstelle eines Features |

Was die Quellen sagen:

- Fowler zum Anemic Domain Model, zitiert im E-Book: „there is hardly any behavior on these objects, making them little more than bags of getters and setters.“ https://martinfowler.com/bliki/AnemicDomainModel.html
- Microsoft relativiert: Für einen CRUD-Service ist das anämische Modell „not an anti-pattern“; bei vielen sich ändernden Geschäftsregeln „might be an anti-pattern“. [E-Book, Domain Model](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model.md)
- Martin, Dependency Rule: „source code dependencies can only point inwards.“ https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html (Suchauszug)

```text
            Abhängigkeiten zeigen nach innen
  ┌──────────────────────────────────────────────────┐
  │ Api / Infrastructure   (HTTP, EF Core, Mail, …)  │
  │   ┌──────────────────────────────────────────┐   │
  │   │ Application   (Use Cases, Ports)         │   │
  │   │   ┌──────────────────────────────────┐   │   │
  │   │   │ Domain   (Aggregate, Regeln)     │   │   │
  │   │   └──────────────────────────────────┘   │   │
  │   └──────────────────────────────────────────┘   │
  └──────────────────────────────────────────────────┘
```

## 10. Tests: Unit oder Integration?

### Der Namensstreit, belegt

- **Fowler, Bliki „UnitTest“:** unterscheidet _solitary_ (Kollaborateure durch Test Doubles ersetzt) und _sociable_ (echte Kollaborateure). Die Begriffe stammen von Jay Fields. https://martinfowler.com/bliki/UnitTest.html (Suchauszug)
- **Fowler, Bliki „IntegrationTest“:** Manche definieren Unit Test eng als solitary und nennen sociable Tests dann „Integration Tests“. https://martinfowler.com/bliki/IntegrationTest.html (Suchauszug)
- **Vladimir Khorikov, _Unit Testing Principles, Practices, and Patterns_ (Manning, 2020), Kapitel 2:**
  - Die London-Schule ersetzt alle veränderlichen Kollaborateure durch Mocks. Die klassische Schule ersetzt nur geteilte Abhängigkeiten außerhalb des Prozesses. https://enterprisecraftsmanship.com/posts/when-to-mock/ (Suchauszug)
  - Die Anwendungsdatenbank ist bei ihm das Beispiel einer geteilten Abhängigkeit. https://enterprisecraftsmanship.com/posts/unit-testing-dependencies/ (Suchauszug)
  - Ein Unit Test prüft ein kleines Stück Verhalten, schnell und isoliert von anderen Tests. Ein Integrationstest ist ein Test, der mindestens eines dieser Kriterien nicht erfüllt. (nicht verifiziert: nur in Sekundärquellen gesehen)

**Schluss:** Ein Test durch die öffentliche Schnittstelle eines Moduls gegen eine echte Datenbank ist nach jeder dieser Definitionen ein Integrationstest. Der Name ist unwichtig. Wichtig ist die Abwägung.

### Die Abwägung

|  | Regeltest am Aggregat (ohne DB) | Test durch die Schnittstelle (mit echter DB) |
| --- | --- | --- |
| Übersteht Refactoring | ja, solange die Aggregat-Methode bleibt | ja, am besten |
| Deckt echtes SQL, Mapping, Constraints ab | nein | ja |
| Geschwindigkeit | Millisekunden | langsamer; laut EF-Docs lokal „usually extremely fast“ (übernommen aus `dotnet-persistence-and-repositories.md`) |
| Fehler lokalisieren | genau eine Regel | irgendwo im Durchstich |
| Viele Regelvarianten durchspielen | billig | teuer |

### Regel (Eigene Einschätzung)

- Regeln, die auf Aggregaten leben, werden **ohne Datenbank** getestet.
- Orchestrierung und Persistenz werden **durch die öffentliche Schnittstelle mit der echten Datenbank** getestet.
- **Auf das Verhältnis achten.** Wenn die Regeln wirklich auf den Aggregaten liegen, brauchen viele Regeltests keine Datenbank. Braucht fast jeder Test die Datenbank, liegen die Regeln vermutlich im Service.

## 11. Der Sweet Spot auf einer Seite (Eigene Einschätzung)

Alles in diesem Abschnitt ist Urteil. Die Bausteine sind oben belegt.

- **Clean Architecture mit Feature-Schnitt.** Schichten für die Abhängigkeitsrichtung, Features für die Zuständigkeit.
- **Ein Application Service pro Feature.** Er organisiert, er entscheidet nichts.
- **Rich Model, wo es Regeln gibt. Dünn, wo es CRUD ist.**
- **Ein Commit pro Use Case.**
- **Direkter Aufruf als Default.** Events für Zyklusvermeidung und für optionale Reaktionen.
- **Outbox mit dem ersten externen Handler**, nicht vorher.
- **Event Sourcing nur, wo aus der Historie etwas abgeleitet werden muss**, nicht wo sie nur gelesen wird.
- **Workflow Engine nur bei vielen langlaufenden Prozessen über mehrere Systeme.**

### Die Fragen in Reihenfolge

```text
 1. Gibt es hier Regeln oder Zustandsübergänge?
    ├─ Nein → dünnes Modell, CRUD                                   (§4)
    └─ Ja   → Rich Model: Regel ins Aggregat, Werte als Value Object (§3, §4)

 2. Was muss sofort gemeinsam konsistent sein?
    → das ist das Aggregat; alles andere per Id referenzieren       (§3)

 3. Wer entscheidet, wer organisiert?
    → Aggregat entscheidet, Service lädt, reicht hinein, committet  (§4)

 4. Wie viele Commits?
    → einer; mehr nur mit entworfenem Zwischenzustand               (§5)

 5. Muss etwas außerhalb des Aggregats passieren?
    ├─ Zwingend, kein Zyklus → direkter Aufruf                      (§6)
    ├─ Zwingend, Zyklus      → Event in Transaktion / Orchestrator  (§6)
    └─ Optional              → Event; Handler-Lösch-Test bestanden  (§6)

 6. Soll ein Fehler in der Reaktion den Use Case verhindern?
    ├─ Ja                    → Event in der Transaktion             (§7)
    └─ Nein / extern / langsam → Outbox, Handler idempotent         (§7)

 7. Muss aus der Historie etwas abgeleitet werden?
    ├─ Nein, nur lesen → Zustand + Journal aus Domain Events        (§8)
    └─ Ja              → Event Sourcing                             (§8)

 8. Viele langlaufende Prozesse über mehrere Systeme?
    ├─ Nein → Aggregat mit Status, ggf. Outbox                      (§9)
    └─ Ja   → Workflow Engine prüfen                                (§9)

 9. Wie testen?
    → Regeln am Aggregat ohne DB, Durchstich mit echter DB          (§10)
```

## Quellen

Status: **V** = Volltext gelesen am 2026-11-30, **S** = nur Suchauszug der Originalseite, **N** = nicht verifiziert.

### Begriffe und Modell

| Quelle | Stützt | Status |
| --- | --- | --- |
| Martin Fowler, _Patterns of Enterprise Application Architecture_ (2002), „Domain Model“, https://martinfowler.com/eaaCatalog/domainModel.html | Ursprung Rich Model | N |
| Martin Fowler, „AnemicDomainModel“, https://martinfowler.com/bliki/AnemicDomainModel.html | Definition anämisches Modell (Zitat über das E-Book) | Zitat V, Seite N |
| Eric Evans, _Domain-Driven Design_ (Addison-Wesley, 2003) | Bausteine; Zitate zu Entity, Value Object, Application Layer, S. 128 über das E-Book | Zitate V, Buch N |
| Robert C. Martin, „The Clean Architecture“ (2012), https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html | Dependency Rule | S |
| John Ousterhout, _A Philosophy of Software Design_ (2018), https://web.stanford.edu/~ouster/cgi-bin/aposd.php | tiefe Module | N |
| Microsoft, _.NET Microservices: Architecture for Containerized .NET Applications_, Kapitel [DDD-orientierter Microservice](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice.md), [Domain Model](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model.md), [Persistenzschicht](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design.md) | DDD nur bei komplexer Fachlogik; Aggregat-Definition; Repository pro Aggregat; Bogard-Zitat | V |
| Jimmy Bogard, „Vertical Slice Architecture“, https://www.jimmybogard.com/vertical-slice-architecture/ | Gegenstimme: Schnitt nach Features | S |

### Tests

| Quelle | Stützt | Status |
| --- | --- | --- |
| Martin Fowler, „UnitTest“, https://martinfowler.com/bliki/UnitTest.html; „IntegrationTest“, https://martinfowler.com/bliki/IntegrationTest.html | solitary vs. sociable; uneinheitlicher Gebrauch von „Integration Test“ | S |
| Vladimir Khorikov, _Unit Testing Principles, Practices, and Patterns_ (Manning, 2020), Kap. 2; https://enterprisecraftsmanship.com/posts/when-to-mock/, https://enterprisecraftsmanship.com/posts/unit-testing-dependencies/ | klassische vs. London-Schule; Datenbank als geteilte Abhängigkeit | S; Definition Integrationstest N |

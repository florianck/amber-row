# Backend-Architektur-Spickzettel: ASP.NET Core, eine Datenbank, REST (recherchiert 2026-11-30)

Frage: Nach welchen Regeln entscheidet man in einem ASP.NET-Core-Backend mit einer Datenbank und einer REST-API, wohin Logik gehört, wann committet wird, wann ein Event statt eines Aufrufs passt, und wann Outbox, Event Sourcing oder eine Workflow Engine ihren Preis wert sind?

Dies ist ein Nachschlagewerk für Konzepte und Abwägungen. Es beschreibt keinen Code. Die Beispiele nutzen Cabinet, Bottle und Owner, weil die Begriffe bekannt sind. Die Beispielregeln sind zur Anschauung gewählt und teils erfunden.

**Quellenvorbehalt.** Am 2026-11-30 im Volltext gelesen: die verlinkten Originalseiten von Fowler, Vernon (drei PDFs), Richardson, AWS, Azure Architecture Center, Hohpe/Woolf, Dahan, Bogard, Martin, Khorikov, Npgsql, Greg Young und Temporal Cloud; dazu die Markdown-Quellen der Dokumentationen auf GitHub (Microsoft-E-Book, EF Core, Temporal, Marten, Wolverine, NServiceBus, Debezium, Durable Task Framework, CAP, Elsa), Lizenzdateien und NuGet-Metadaten. Links auf `raw.githubusercontent.com` zeigen auf genau den gelesenen Text. Offen bleiben:

- **Nur als Buch vorhanden:** Khononovs Entscheidungsbaum (O'Reilly antwortet mit 403), Khorikovs Kapitel 2, Ousterhouts Definition tiefer Module (der Auszug auf seiner Seite ist ein Scan ohne Text), Evans' Buch, das Erscheinungsjahr von Martins Buch.
- **Seite nicht erreichbar:** Hellands Papier (`queue.acm.org` 403, `cidrdb.org` keine Verbindung; gelesen wurde nur sein eigenes Abstract), `masstransit.io`.
- **In der Dokumentation nicht gefunden:** Details zu MassTransit-Sagas.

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
| **(Suchauszug)** | Originalseite nicht abrufbar; nur ein Suchmaschinen-Auszug der Originalseite stützt die Aussage. Betrifft nur noch Khononovs Kapitelstruktur und die MassTransit-Ankündigung |
| **(nicht verifiziert)** | Quelle nicht gelesen; Aussage aus dem Gedächtnis. Der Grund steht jeweils dabei oder im Quellenvorbehalt |
| **Eigene Einschätzung** | Interpretation oder Synthese aus dem Gespräch, keine Quelle sagt das so |

Gegenstimmen, die man kennen sollte:

- **Jimmy Bogard braucht keine Repositories.** Zitiert im E-Book: „I'm really not a fan of repositories, mainly because they hide the important details of the underlying persistence mechanism.“ Microsoft selbst folgert: Repositories „might be useful, but they are not critical for your DDD design“. [E-Book, Persistenzschicht](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design.md)
- **Bogard schneidet nach Features statt nach Schichten** (Vertical Slice Architecture, 2018): „Minimize coupling between slices, and maximize coupling in a slice.“ Dann brauche man keine geteilten Schicht-Abstraktionen „like repositories, services, controllers“. https://www.jimmybogard.com/vertical-slice-architecture/
- **Microsoft hält DDD für einfache CRUD-Services für zu viel.** „DDD approaches should be applied only if you are implementing complex microservices with significant business rules. Simpler responsibilities, like a CRUD service, can be managed with simpler approaches.“ [E-Book, DDD-orientierter Microservice](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice.md)
- **Kein Konsens, ob Domain Events vor oder nach dem Commit laufen.** Das E-Book nennt die Frage „a controversial one“ und sagt: „both approaches (single atomic transaction and eventual consistency) can be right“. [E-Book, Domain Events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/domain-events-design-implementation.md)

## 2. Die drei Quellen der Begriffe

| Quelle | Liefert | Merksatz |
| --- | --- | --- |
| Martin Fowler: _Patterns of Enterprise Application Architecture_ (2002), Muster „Domain Model“; Bliki „AnemicDomainModel“ (2003) | die **Idee**: Daten und Verhalten gehören ins selbe Objekt | Rich Model = das Objekt entscheidet selbst |
| Eric Evans: _Domain-Driven Design_ (2003) | die **Bausteine**: Entity, Value Object, Aggregate, Repository, Domain Service, Ubiquitous Language, Bounded Context | DDD = Vokabular für das Modell |
| Robert C. Martin: Blogpost „The Clean Architecture“ (2012), Buch _Clean Architecture_ (2017, Jahr nicht verifiziert) | den **Ort**: Abhängigkeiten zeigen nach innen, die Domäne kennt keine Infrastruktur | Clean Architecture = wo die Bausteine wohnen |
| John Ousterhout: _A Philosophy of Software Design_ (2018; 2. Auflage 2021), Kapitel „Modules Should Be Deep“ (Kapitel und Definition nicht verifiziert: nur im Buch) | **tiefe Module**: kleine Schnittstelle, viel Funktion dahinter | Maßstab für die Schnittstelle eines Features |

Was die Quellen sagen:

- Fowler, PoEAA „Domain Model“: „An object model of the domain that incorporates both behavior and data.“ https://martinfowler.com/eaaCatalog/domainModel.html
- Fowler zum Anemic Domain Model: „there is hardly any behavior on these objects, making them little more than bags of getters and setters.“ Er nennt es ein Anti-Pattern, weil es „just a procedural style design“ ist. https://martinfowler.com/bliki/AnemicDomainModel.html
- Microsoft relativiert: Für einen CRUD-Service ist das anämische Modell „not an anti-pattern“; bei vielen sich ändernden Geschäftsregeln „might be an anti-pattern“. [E-Book, Domain Model](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model.md)
- Martin, Dependency Rule: „source code dependencies can only point inwards.“ „Nothing in an inner circle can know anything at all about something in an outer circle.“ https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html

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

- **Fowler, Bliki „UnitTest“ (2014):** unterscheidet _solitary_ (Kollaborateure durch Test Doubles ersetzt) und _sociable_ (echte Kollaborateure). Die Begriffe stammen von Jay Fields. https://martinfowler.com/bliki/UnitTest.html
- **Fowler, Bliki „IntegrationTest“ (2018):** Der Begriff ist mehrdeutig. Es gibt _narrow_ (ein Stück Code gegen einen Dienst oder ein Double) und _broad_ (alles live). Manche definieren Unit Test eng als solitary und nennen sociable Tests dann „Integration Tests“. Fowler selbst ist deshalb „wary with ‚integration test‘“ und sagt für beide Arten weiter „unit test“. https://martinfowler.com/bliki/IntegrationTest.html
- **Vladimir Khorikov:**
  - Die London-Schule ersetzt alle veränderlichen Abhängigkeiten durch Mocks. Die klassische Schule ersetzt nur geteilte (veränderliche, prozessfremde) Abhängigkeiten. Er hält beide für falsch: Nur _unmanaged_ Abhängigkeiten (SMTP-Server, Message Bus) gehören gemockt. Für _managed_ Abhängigkeiten wie die eigene Datenbank gilt: „Use real instances of managed dependencies in tests.“ https://enterprisecraftsmanship.com/posts/when-to-mock/
  - Die Anwendungsdatenbank ist prozessfremd und geteilt. Startet man sie pro Testlauf in einem Docker-Container, ist sie prozessfremd, aber nicht mehr geteilt. https://enterprisecraftsmanship.com/posts/unit-testing-dependencies/
  - Seine Definition im Blog (2016): „Integration tests are tests that, unlike unit tests, work with some of the volatile dependencies directly (usually with the database and the file system).“ https://enterprisecraftsmanship.com/posts/pragmatic-integration-testing/
  - Buch _Unit Testing Principles, Practices, and Patterns_ (Manning, 2020), Kapitel 2: Ein Unit Test prüft ein kleines Stück Verhalten, schnell und isoliert; ein Integrationstest erfüllt mindestens eines dieser Kriterien nicht. (nicht verifiziert: nur im Buch; das Inhaltsverzeichnis bestätigt die Abschnitte)

**Schluss:** Ein Test durch die öffentliche Schnittstelle eines Moduls gegen eine echte Datenbank ist nach Khorikov ein Integrationstest. Bei Fowler hängt der Name am Sprachgebrauch: enger Integrationstest oder sociable Unit Test. Der Name ist unwichtig. Wichtig ist die Abwägung.

### Die Abwägung

|  | Regeltest am Aggregat (ohne DB) | Test durch die Schnittstelle (mit echter DB) |
| --- | --- | --- |
| Übersteht Refactoring | ja, solange die Aggregat-Methode bleibt | ja, am besten |
| Deckt echtes SQL, Mapping, Constraints ab | nein | ja |
| Geschwindigkeit | Millisekunden | langsamer; laut [EF-Docs](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/testing/choosing-a-testing-strategy.md) lokal „usually extremely fast“ |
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

Status: **V** = Volltext gelesen am 2026-11-30, **S** = nur Suchauszug der Originalseite, **N** = nicht verifiziert (Grund siehe Quellenvorbehalt).

### Begriffe und Modell

| Quelle | Stützt | Status |
| --- | --- | --- |
| Martin Fowler, _Patterns of Enterprise Application Architecture_ (2002), „Domain Model“, https://martinfowler.com/eaaCatalog/domainModel.html | Ursprung Rich Model, Definition | V |
| Martin Fowler, „AnemicDomainModel“, https://martinfowler.com/bliki/AnemicDomainModel.html | Definition anämisches Modell, Datum 25.11.2003 | V |
| Eric Evans, _Domain-Driven Design_ (Addison-Wesley, 2003) | Bausteine; Zitate zu Entity, Value Object, Application Layer, S. 128 über das E-Book | Zitate V, Buch N (nur als Buch) |
| Robert C. Martin, „The Clean Architecture“ (2012), https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html | Dependency Rule, Datum 13.08.2012 | V |
| John Ousterhout, _A Philosophy of Software Design_ (2018), https://web.stanford.edu/~ouster/cgi-bin/aposd.php | tiefe Module | Seite V (Buch, 2. Auflage 2021, Kapitel 6 „General-Purpose Modules are Deeper“); Definition N (nur im Buch) |
| Microsoft, _.NET Microservices: Architecture for Containerized .NET Applications_, Kapitel [DDD-orientierter Microservice](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice.md), [Domain Model](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model.md), [Persistenzschicht](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design.md) | DDD nur bei komplexer Fachlogik; Aggregat-Definition; Repository pro Aggregat; Bogard-Zitat | V |
| Jimmy Bogard, „Vertical Slice Architecture“, https://www.jimmybogard.com/vertical-slice-architecture/ | Gegenstimme: Schnitt nach Features, keine Repositories nötig | V |

### Tests

| Quelle | Stützt | Status |
| --- | --- | --- |
| Martin Fowler, „UnitTest“, https://martinfowler.com/bliki/UnitTest.html; „IntegrationTest“, https://martinfowler.com/bliki/IntegrationTest.html | solitary vs. sociable; narrow vs. broad; uneinheitlicher Gebrauch von „Integration Test“ | V |
| Vladimir Khorikov, https://enterprisecraftsmanship.com/posts/when-to-mock/, https://enterprisecraftsmanship.com/posts/unit-testing-dependencies/, https://enterprisecraftsmanship.com/posts/pragmatic-integration-testing/ | klassische vs. London-Schule; managed vs. unmanaged; Datenbank; Definition Integrationstest | V |
| Vladimir Khorikov, _Unit Testing Principles, Practices, and Patterns_ (Manning, 2020), Kap. 2 | Drei-Kriterien-Definition | N (nur als Buch; Inhaltsverzeichnis im [Auszug](https://enterprisecraftsmanship.com/files/Unit-Testing-Chapter-1-Excerpt.pdf) gelesen) |

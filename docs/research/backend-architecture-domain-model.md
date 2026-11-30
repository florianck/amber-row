# Backend-Architektur: Domain Model und Application Service (recherchiert 2026-11-30)

Teil des [Backend-Architektur-Spickzettels](backend-architecture-cheat-sheet.md). Dort stehen die Markierungen (Suchauszug, nicht verifiziert, Eigene Einschätzung), der Quellenvorbehalt und die Übersicht aller Abschnitte.

## 3. DDD-Bausteine

### Taktische Bausteine

| Baustein | Was es ist | Beispiel |
| --- | --- | --- |
| **Entity** | Objekt mit Identität. Zwei Entities mit gleichen Werten sind trotzdem verschieden | Zwei identische Flaschen sind zwei `Bottle` |
| **Value Object** | Durch seinen Wert definiert, unveränderlich, prüft sich beim Erzeugen selbst | `CabinetName` (nicht leer, max. Länge); `BottleId` statt `Guid` |
| **Aggregate** | Gruppe von Objekten, die zusammen konsistent sein muss. Wird als Ganzes geladen und gespeichert | `Bottle` mit seinen `TastingNotes` |
| **Aggregate Root** | Die eine Entity, über die jeder Zugriff auf das Aggregat läuft | `Bottle` |
| **Repository** | Lädt und speichert ganze Aggregate. Eines pro Aggregat | `IBottleRepository.Find(id)` |
| **Domain Service** | Zustandslose Regel über mehrere Aggregate. Kein I/O | „Darf diese Bottle in dieses Cabinet?“, wenn beide Objekte dafür nötig sind |
| **Domain Event** | Tatsache in der Vergangenheitsform | `BottleFinished`, `CabinetDeleted` |
| **Application Service** | Der Use Case. Liegt eine Schicht darüber, enthält keine Regel | `Bottles.MoveTo(bottleId, cabinetId)` |

Belege:

- Entity, Evans zitiert im E-Book: „an object primarily defined by its identity is called an Entity.“
- Value Object, Evans zitiert im E-Book: „Many objects do not have conceptual identity. These objects describe certain characteristics of a thing.“
- Aggregate: „An aggregate is a group of objects that must be consistent together“. Die Root „should be the only entry point for updates to the aggregate“. [E-Book, Domain Model](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model.md)
- Repository: „one repository per aggregate root“, „You should never create a repository for each table.“ [E-Book, Persistenzschicht](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design.md)
- Application Layer, Evans zitiert im E-Book: Sie „is kept thin. It does not contain business rules or knowledge, but only coordinates tasks and delegates work“.

### Die drei Aggregat-Regeln

1. **Zugriff nur über die Root.** Niemand ändert ein Kind-Objekt direkt.
2. **Andere Aggregate nur per Id referenzieren.** Keine Navigation Property hinüber. Das E-Book nennt es „good practice … to disallow direct navigation between aggregates and only having the foreign key (FK) field“.
3. **Nach jeder Methode gültig.** Kein Aufrufer kann das Aggregat in einen ungültigen Zustand bringen.

```text
  Aggregat Cabinet                 Aggregat Bottle
 ┌────────────────────┐          ┌───────────────────────────┐
 │ Cabinet (Root)     │          │ Bottle (Root)             │
 │  Id: CabinetId     │◄── Id ───│  CabinetId: CabinetId     │
 │  Name: CabinetName │          │  Name, SpiritCategory     │
 │  OwnerId: OwnerId ─┼── Id ──► │  TastingNotes (Value Obj.)│
 └────────────────────┘  Owner   └───────────────────────────┘
   kein Objektverweis, nur die Id des anderen Aggregats
```

**Was gehört ins Aggregat?** Alles, was _sofort und gemeinsam_ konsistent sein muss. Das E-Book: „Those entities that need to be transactionally consistent are what forms an aggregate.“

**Klein halten.** Vaughn Vernon, „Effective Aggregate Design“ (2011), Teil I–III. Seine vier Regeln: echte Invarianten in Konsistenzgrenzen modellieren; kleine Aggregate entwerfen; andere Aggregate per Identität referenzieren; außerhalb der Grenze Eventual Consistency nutzen. Große Aggregate scheitern bei ihm an Transaktionskonflikten gleichzeitiger Benutzer, an Performance und an Skalierung. https://www.dddcommunity.org/library/vernon_2011/

### Strategisches DDD in zwei Sätzen

- **Ubiquitous Language:** ein Glossar, das Fachleute und Code gleich benutzen. Das E-Book: Wichtig sind nicht die Muster, „but organizing the code so it is aligned to the business problems, and using the same business terms“.
- **Bounded Context:** der Bereich, in dem ein Begriff genau eine Bedeutung hat. „Owner“ in der Verwaltung und „Owner“ in einer Abrechnung wären zwei Modelle.

### Was man sich merken sollte

- **Value Objects sind der billigste Gewinn.** Getypte Ids und selbstprüfende Werte kosten wenig und verhindern ganze Fehlerklassen. (Eigene Einschätzung)
- **Aggregate klein halten.** (Vernon, siehe oben)
- **Das Aggregat ist die Konsistenzgrenze für Regeln, nicht zwingend für Transaktionen.**
  - Die Regel „eine Transaktion = ein Aggregat“ schreibt das E-Book Evans _und_ Vernon zu. Vernon, Teil I: „a properly designed bounded context modifies only one aggregate instance per transaction in all cases.“ Er nennt das „a rule of thumb“, die „the goal in most cases“ sein soll.
  - Die Begründung laut E-Book: Bei Transaktionen über viele Aggregate „the number of database locks will be substantial in large-scale applications with high scalability needs“. Vernon selbst schließt Teil II damit, dass die Regeln „optimally performing and highly scalable systems“ stützen. Das Motiv ist also Konfliktfreiheit, Performance und Skalierung.
  - Die Gegenposition laut E-Book: Bogard und andere „are okay with spanning a single transaction across several aggregates“, wenn die weiteren Aggregate Nebenwirkungen desselben Befehls sind.
  - Die Warnung des E-Books: Braucht eine Operation _immer_ eine atomare Transaktion über mehrere Aggregate, „you might ask whether your aggregate should be larger or wasn't correctly designed“.
  - Vernon, Teil II, „Reasons To Break the Rules“: Ein erfahrener Praktiker dürfe mehrere Aggregate in einer Transaktion speichern, „but only with good reason“. Seine vier Gründe: Bequemlichkeit der Oberfläche (Stapel anlegen), fehlende technische Mittel (kein Messaging, keine Timer, keine Hintergrund-Threads), vorgeschriebene globale Transaktionen, Abfrage-Performance. Zugleich: „we don't go in search of excuses to break the aggregate rules of thumb.“
  - **Eigene Einschätzung:** In einem Monolithen mit einer Datenbank sind mehrere Aggregate in einem Commit in Ordnung. Der Skalierungsgrund greift dort selten.
- **Die gemeinsame Sprache ist mehr wert als die Muster.** (E-Book, siehe oben)
- **Taktisches DDD lohnt nur bei echter Fachlogik.** (E-Book, siehe Abschnitt 1)

## 4. Application Service vs. Rich Domain Model: was gehört wohin

> **Das Domain Model entscheidet, der Application Service organisiert.**

```text
  Application Service                     Aggregat
 ┌───────────────────────────────┐      ┌───────────────────────────────┐
 │ 1. lädt                       │      │ prüft Regeln                  │
 │ 2. holt fehlende Information  │      │ ändert Zustand                │
 │ 3. fragt das Aggregat ────────┼────► │ lehnt mit Fehler ab           │
 │ 4. committet                  │      │ erzeugt Events                │
 │ 5. gibt zurück                │      │                               │
 │                               │      │                               │
 │ kennt: DB, Uhr, aktueller     │      │ kennt: nur sich selbst        │
 │        Owner                  │      │                               │
 │ trifft keine fachliche        │      │ macht kein I/O                │
 │ Entscheidung                  │      │                               │
 └───────────────────────────────┘      └───────────────────────────────┘
```

Beleg: Evans (Application Layer „does not contain business rules“, siehe Abschnitt 3). Das E-Book: Fachlogik gehört „within the aggregate roots…, child entities, or domain services, but not within the command handler“. [E-Book, Application Layer](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-application-layer-implementation-web-api.md)

### Beispiel: Bottle in ein anderes Cabinet verschieben

Das Bottle-Aggregat kennt den Besitzer des Ziel-Cabinets nicht. Der Service schlägt ihn nach und reicht ihn als Parameter hinein. Die Entscheidung trifft das Aggregat.

```csharp
// Application Service: organisiert
public async Task<Result> MoveTo(BottleId bottleId, CabinetId targetId, CancellationToken ct)
{
    var bottle = await bottles.Find(bottleId, ct);
    var target = await cabinets.Find(targetId, ct);
    if (bottle is null || target is null) return Result.NotFound();

    var result = bottle.MoveTo(target.Id, target.OwnerId);   // Aggregat entscheidet
    if (result.IsFailure) return result;

    await unitOfWork.SaveChanges(ct);                        // ein Commit
    return Result.Ok();
}

// Aggregat: entscheidet
public Result MoveTo(CabinetId target, OwnerId targetOwner)
{
    if (IsFinished) return Result.Fail("Eine ausgetrunkene Bottle wird nicht verschoben.");
    if (targetOwner != OwnerId) return Result.Fail("Das Ziel-Cabinet gehört einem anderen Owner.");
    CabinetId = target;
    Raise(new BottleMoved(Id, target));
    return Result.Ok();
}
```

### Drei Testfragen

| Frage | Ja | Nein |
| --- | --- | --- |
| Würde ein Fachexperte es als Regel formulieren? | Aggregat | Service |
| Braucht es I/O (DB, Uhr, HTTP, aktueller Benutzer)? | Service holt es und reicht es hinein | Aggregat |
| Lässt es sich ohne Datenbank testen? | Aggregat | Service |

(Eigene Einschätzung; die Trennung selbst stammt von Evans.)

### Beispielsätze einsortiert

| Satz | Wohin |
| --- | --- |
| „Eine ausgetrunkene Bottle steht nie auf dem Menu.“ | Aggregat |
| „Ein CabinetName ist nicht leer und höchstens 60 Zeichen lang.“ | Value Object |
| „Eine Bottle darf nur in ein Cabinet desselben Owners.“ | Aggregat (Service liefert den Owner des Ziels) |
| „Lade die Bottle, die zur Id in der URL gehört.“ | Service |
| „Wer ist gerade angemeldet?“ | Service |
| „Wie spät ist es?“ | Service fragt die Uhr, reicht die Zeit hinein |
| „Speichere und antworte mit 204.“ | Service und Endpoint |

### Anemic und Rich nebeneinander

```csharp
// Anemic: jeder darf alles setzen             // Rich: nur die Methode ändert den Zustand
public class Bottle                            public class Bottle
{                                              {
    public bool IsFinished { get; set; }           public bool IsFinished { get; private set; }
    public bool IsOffMenu { get; set; }            public bool IsOffMenu { get; private set; }
}
                                                   public Result Finish()
// Regel steht im Service:                         {
if (!bottle.IsFinished)                                if (IsFinished) return Result.Fail("…");
{                                                      IsFinished = true;
    bottle.IsFinished = true;                          Raise(new BottleFinished(Id));
}                                                      return Result.Ok();
                                                   }
                                               }
```

### Grauzonen

- **Eindeutigkeit** („kein Owner hat zwei Cabinets mit demselben Namen“): Das Aggregat sieht die anderen nicht. Der Service fragt das Repository, _und_ die Datenbank bekommt einen Unique Index. Nur der Index schützt gegen zwei gleichzeitige Requests. (Eigene Einschätzung; dass die Datenbank bei gleichzeitigem Einfügen einen Unique-Constraint-Fehler wirft, steht in den [EF-Core-Docs zu Concurrency](https://raw.githubusercontent.com/dotnet/EntityFramework.Docs/main/entity-framework/core/saving/concurrency.md))
- **Regel über mehrere Aggregate:** Domain Service. Er bekommt die Aggregate als Parameter und macht kein I/O.

### Gerüche

- Ein `if` über Felder eines Aggregats im Service, danach ein Property-Set. Die Regel gehört ins Aggregat.
- Ein Repository oder `DbContext` wird in ein Aggregat injiziert. Der Service soll die Daten holen.
- **Kein Geruch:** Ein Service, der nur lädt, eine Methode aufruft und speichert. Das ist der Zielzustand.

### Zweite Achse: Anemic oder Rich

- Die Frage ist unabhängig davon, ob Features über Events oder direkt miteinander reden.
- Rich lohnt, wo es Invarianten und Zustandsübergänge gibt.
- Für CRUD ist ein dünnes Modell in Ordnung (Microsoft, siehe Abschnitt 2).
- Die Antwort darf pro Feature verschieden ausfallen.

**Veröffentlichter Entscheidungsbaum:** Vlad Khononov, _Learning Domain-Driven Design_ (O'Reilly, 2021), Kapitel 10 „Design Heuristics“, Abschnitt „Tactical Design Decision Tree“. Kapitel 5 behandelt Transaction Script und Active Record als Muster für „relatively simple business logic“, Kapitel 6 das Domain Model, Kapitel 7 das Event-Sourced Domain Model. https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/ (Suchauszug: Kapitelstruktur und Abschnittstitel bestätigt)

Die Zweige des Baums konnten nicht nachgelesen werden: Das Buch gibt es nur gegen Bezahlung, O'Reilly antwortet mit 403. Die folgende Wiedergabe ist **aus dem Gedächtnis und nicht verifiziert**:

```text
Khononov (nicht verifiziert): Wie wird die Fachlogik implementiert?

Verfolgt die Subdomain Geld, braucht sie ein lückenloses Audit-Log
oder soll ihr Verhalten tief analysiert werden?
├─ Ja  → Event-Sourced Domain Model
└─ Nein
   ├─ Ist die Fachlogik komplex (Regeln, Invarianten, Algorithmen)?
   │    └─ Ja → Domain Model
   └─ Nein
        ├─ Komplexe Datenstrukturen? → Active Record
        └─ Sonst                     → Transaction Script
```

- Komplexe Logik erwartet er in Core Subdomains, einfache in Supporting und Generic Subdomains. (nicht verifiziert)
- Das Muster bestimmt bei ihm auch Architektur und Teststrategie. (nicht verifiziert)

## Quellen

Status: **V** = Volltext gelesen am 2026-11-30, **S** = nur Suchauszug der Originalseite, **N** = nicht verifiziert (Grund siehe Quellenvorbehalt).

### Begriffe und Modell

| Quelle | Stützt | Status |
| --- | --- | --- |
| Martin Fowler, _Patterns of Enterprise Application Architecture_ (2002), „Domain Model“, https://martinfowler.com/eaaCatalog/domainModel.html | Ursprung Rich Model, Definition | V |
| Martin Fowler, „AnemicDomainModel“, https://martinfowler.com/bliki/AnemicDomainModel.html | Definition anämisches Modell, Datum 25.11.2003 | V |
| Eric Evans, _Domain-Driven Design_ (Addison-Wesley, 2003) | Bausteine; Zitate zu Entity, Value Object, Application Layer, S. 128 über das E-Book | Zitate V, Buch N (nur als Buch) |
| Robert C. Martin, „The Clean Architecture“ (2012), https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html | Dependency Rule, Datum 13.08.2012 | V |
| John Ousterhout, _A Philosophy of Software Design_ (2018), https://web.stanford.edu/~ouster/cgi-bin/aposd.php | tiefe Module | Seite V, Definition N (nur im Buch) |
| Vaughn Vernon, „Effective Aggregate Design“ I–III (2011), https://www.dddcommunity.org/library/vernon_2011/ | vier Regeln, eine Aggregat-Instanz pro Transaktion als Faustregel, vier Gründe für Ausnahmen | V (Teil I und II; Teil III nur überflogen) |
| Vlad Khononov, _Learning Domain-Driven Design_ (O'Reilly, 2021), Kap. 5–7 und 10, https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/ | Entscheidungsbaum Transaction Script / Active Record / Domain Model / Event-Sourced | Struktur S, Zweige N (Bezahlschranke, 403) |
| Microsoft, _.NET Microservices: Architecture for Containerized .NET Applications_, Kapitel [DDD-orientierter Microservice](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice.md), [Domain Model](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model.md), [Persistenzschicht](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design.md) | DDD nur bei komplexer Fachlogik; Aggregat-Definition; Repository pro Aggregat; Bogard-Zitat | V |
| Jimmy Bogard, „Vertical Slice Architecture“, https://www.jimmybogard.com/vertical-slice-architecture/ | Gegenstimme: Schnitt nach Features | V |

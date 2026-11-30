# Backend-Architektur: Event Sourcing und Workflow Engines (recherchiert 2026-11-30)

Teil des [Backend-Architektur-Spickzettels](backend-architecture-cheat-sheet.md). Dort stehen die Markierungen (Suchauszug, nicht verifiziert, Eigene Einschätzung), der Quellenvorbehalt und die Übersicht aller Abschnitte.

## 8. Event Sourcing

**Idee:** Man speichert, _was passiert ist_, nicht den aktuellen Zustand.

```text
 Zustand speichern                       Event Sourcing
 ┌──────────────────────────────┐        ┌─────────────────────────────────────┐
 │ orders                       │        │ events (nur anfügen)                │
 │ id=7  status=Shipped  sum=40 │        │ 1  OrderPlaced    {id:7, sum:30}    │
 └──────────────────────────────┘        │ 2  ItemAdded      {id:7, +10}       │
   UPDATE überschreibt den alten Wert    │ 3  OrderPaid      {id:7}            │
                                         │ 4  OrderShipped   {id:7}            │
                                         └─────────────────────────────────────┘
                                           Zustand = alle Events nacheinander anwenden
```

- **Laden** heißt Abspielen (Replay) der Events eines Aggregats.
- **Listen und Suchen** laufen über **Projektionen**: aus den Events abgeleitete Lesetabellen.

Quellen:

- Martin Fowler, „Event Sourcing“ (12. Dezember 2005): „Complete Rebuild“ (Zustand verwerfen und aus dem Log neu aufbauen), „Temporal Query“ (Zustand zu jedem Zeitpunkt bestimmen) und „Event Replay“ (ein falsches Event korrigieren und die Folgen neu berechnen). https://martinfowler.com/eaaDev/EventSourcing.html
- Microsoft, Azure Architecture Center, „Event Sourcing pattern“, https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing:
  - Events liegen in einem Append-only-Speicher, der „the system of record“ ist.
  - „Event sourcing is a complex pattern that introduces significant trade-offs.“ Der Umstieg hin oder zurück ist teuer.
  - Aus „Problems and considerations“: Projektionen sind nur „eventually consistent“. Events werden nie geändert; korrigiert wird mit einem „compensating event“. Schemaänderungen brauchen Versionskennung oder Upcasting. Lange Streams brauchen Snapshots. Zustellung an Konsumenten ist „typically at least once“, Handler müssen idempotent sein. Unveränderliche Events kollidieren mit Löschpflichten für personenbezogene Daten.
  - Nicht geeignet für einfaches CRUD ohne Bedarf an Audit, Replay oder Rekonstruktion. Kein Alles-oder-nichts: gezielt nur dort einsetzen, wo es sich lohnt.
- Microsoft, E-Book: ES bringt Historie und Zustand zu jedem früheren Zeitpunkt, „requires you to rearchitect most of your system and introduces many other complexities“. [E-Book, Integration Events](https://raw.githubusercontent.com/dotnet/docs/main/docs/architecture/microservices/multi-container-microservice-net-applications/subscribe-events.md)
- Greg Young, _Versioning in an Event Sourced System_ (Leanpub, online frei lesbar, laut Seite zu 90 % fertig, Stand 2017): „The moment you allow a single edit of an event, maintaining a proper audit log becomes impossible.“ Upcasting heißt, die alte Version beim Lesen in die neue umzuwandeln. Weitere Kapitel: „Weak Schema“, „Copy and Replace“. https://leanpub.com/esversioning (Kapitel „Why can't I update an event?“, „Basic Type Based Versioning“ und „Weak Schema“ gelesen)
- Marten (Event Store für .NET auf PostgreSQL), [Events Versioning](https://raw.githubusercontent.com/JasperFx/marten/master/docs/events/versioning.md): „The best strategy is not to change the past data but compensate our mishaps.“ Und: „it's unavoidable in the living system not to have event schema migrations.“

| Gewinn | Kosten |
| --- | --- |
| Lückenlose Nachvollziehbarkeit. Historie und Zustand können nicht auseinanderlaufen, weil die Historie der Zustand ist | Events leben ewig. Alte Formate müssen lesbar bleiben (Versionierung, Upcasting) |
| Fehler reproduzieren: exakt dieselbe Folge noch einmal abspielen | Daten reparieren geht nicht per `UPDATE`, sondern über ausgleichende Events |
| Neue Lesemodelle nachträglich aus alten Events bauen | Projektionen sind zusätzlicher Code und können nachhängen |
| Passt gut zu Zustandsautomaten | Lernkurve für das ganze Team |

**Für .NET: Marten.** Lizenz MIT ([LICENSE](https://raw.githubusercontent.com/JasperFx/marten/master/LICENSE), NuGet-Paket 9.64.0). Bezahlter Support über JasperFx ist optional. Drei Arten von Projektionen laut [Doku](https://raw.githubusercontent.com/JasperFx/marten/master/docs/events/projections/index.md):

| Art | Wann berechnet | Konsistenz |
| --- | --- | --- |
| Inline | beim Speichern der Events, „in the same unit of work“ | sofort |
| Async | Hintergrundprozess (Async Daemon) | „eventual consistency“ |
| Live | bei jeder Anfrage aus den Events, nichts gespeichert | sofort, kostet Rechenzeit |

### Zustand + Journal oder Event Sourcing?

|  | Zustand + Journal | Event Sourcing |
| --- | --- | --- |
| Wahrheit | die Zustandszeile | die Events |
| Können Historie und Zustand auseinanderlaufen? | ja, wenn ein Eintrag vergessen wird | nein |
| Zustand aus der Historie neu aufbauen | nein | ja |
| Abfragen | normales SQL auf den Zustand | über Projektionen |
| Schemaänderung | Migration | Events versionieren, Projektionen neu bauen |

(Eigene Einschätzung als Gegenüberstellung; die Einzelpunkte folgen aus den Quellen oben.)

**Entscheidende Frage:** Will man die Historie nur _lesen_, oder etwas aus ihr _ableiten_ (Zustand rekonstruieren, neue Auswertungen rückwirkend, exakte Reproduktion)? Nur lesen → Journal reicht. Ableiten → Event Sourcing. (Eigene Einschätzung)

**Mittelweg (Eigene Einschätzung):** Jeder Zustandsübergang im Aggregat erzeugt ein Domain Event. Genau diese Events werden als Journal gespeichert. So kann kein Eintrag vergessen werden, und ein späterer Wechsel zu Event Sourcing bleibt offen.

**Wann ES besser passt als üblich (Eigene Einschätzung):** wenige Aggregat-Typen, wenige Event-Typen, kurze Streams. Marten stützt den letzten Punkt: Kurzlebige Streams „may reduce the need to keep all event schemas“.

## 9. Workflow Engines

**Was „Durable Execution“ gibt:** Ein mehrstufiger Ablauf überlebt Abstürze, kann lange warten, wiederholt fehlgeschlagene Schritte und führt eine Historie. Temporal beschreibt sich so: Der Server führt Workflows aus „in a resilient manner that automatically handles intermittent failures, and retries failed operations“. [Temporal README](https://raw.githubusercontent.com/temporalio/temporal/main/README.md)

| Produkt | Hosting | Auflagen an den Workflow-Code | Versionierung laufender Abläufe | Lizenz, Stand 2026-11-30 |
| --- | --- | --- | --- | --- |
| **Temporal** | Eigener „Temporal Service“: Server plus Persistence- und Visibility-Store, selbst betrieben; oder Temporal Cloud, „a managed Durable Execution platform“ mit demselben Server. Die Anwendung stellt Worker | Workflow-Code „must be deterministic to support replay“. I/O gehört in Activities | Worker Versioning oder Patching im Code | Server MIT, .NET-SDK MIT |
| **Durable Task Framework (DTFx)** | Bibliothek im eigenen Prozess; Speicher selbst betrieben (Azure Storage, SQL Server, …) oder der verwaltete Durable Task Scheduler. Community-gepflegt, ohne offiziellen Microsoft-Support | Orchestrierungen müssen deterministisch sein, z. B. kein `DateTime.UtcNow` | eigene Strategien nötig; Codeänderung kann den Replay brechen | Apache-2.0 |
| **Azure Durable Functions / Durable Task SDKs** | Azure Functions bzw. Sidecar oder Durable Task Scheduler; laut DTFx-README der empfohlene Weg für neue Projekte | Orchestratoren „must be deterministic“, weil sie mehrfach abgespielt werden | Versionsattribut an Orchestrierungen im Standalone-Worker | MIT (Functions-Erweiterung und .NET SDK) |
| **Elsa Workflows 3** | Bibliothek „within any .NET application“; Workflows in C#, im Designer oder als JSON. Speichert Definitionen, Instanzen, Bookmarks und Logs über austauschbare Provider (EF Core, MongoDB, Dapper); ohne Provider nur im Speicher | In der Doku keine Determinismus-Auflage gefunden. Ein Workflow hält an einem „Bookmark“ an und wird dort fortgesetzt | Definitionen sind versioniert. Laufende Instanzen wandern nicht automatisch mit; dafür gibt es „Alterations“ | MIT |
| **MassTransit** (Saga State Machines) | Bibliothek für RabbitMQ, Azure Service Bus und Amazon SQS | nicht verifiziert (`masstransit.io` nicht erreichbar) | nicht verifiziert (ebenso) | **v9 kommerziell** (NuGet 9.3.0: Lizenz-URL `massient.com/license`); v8 bleibt Apache-2.0 (letzte: 8.5.12) |
| **Wolverine** (Sagas) | Bibliothek im eigenen Prozess; Saga-Zustand in der Anwendungsdatenbank | Saga ist ein gespeichertes Zustandsdokument plus Nachrichten-Handler | in der Sagas-Doku nicht behandelt | MIT |

Quellen: [Temporal Service](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/temporal-service/temporal-service.mdx), [Temporal Workflow Definition](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/workflow/workflow-definition.mdx), [Temporal Versioning (.NET)](https://raw.githubusercontent.com/temporalio/documentation/main/docs/develop/dotnet/workflows/versioning.mdx), [DTFx README](https://raw.githubusercontent.com/Azure/durabletask/main/README.md), [DTFx Deterministic Constraints](https://raw.githubusercontent.com/Azure/durabletask/main/docs/concepts/deterministic-constraints.md), [DTFx Versioning](https://raw.githubusercontent.com/Azure/durabletask/main/docs/features/versioning.md), [DTFx Backends](https://raw.githubusercontent.com/Azure/durabletask/main/docs/getting-started/choosing-a-backend.md), [Durable Task .NET SDK](https://raw.githubusercontent.com/microsoft/durabletask-dotnet/main/README.md), [Durable Functions Code Constraints](https://learn.microsoft.com/en-us/azure/azure-functions/durable/durable-functions-code-constraints), [Temporal Cloud](https://docs.temporal.io/cloud/overview), [Elsa README](https://raw.githubusercontent.com/elsa-workflows/elsa-core/main/README.md), Elsa-Doku ([Persistence-Wiki](https://raw.githubusercontent.com/elsa-workflows/elsa-core/main/core/docs/wiki/persistence.md), [Persistence](https://raw.githubusercontent.com/elsa-workflows/elsa-gitbook/main/guides/persistence/README.md), [Concepts](https://raw.githubusercontent.com/elsa-workflows/elsa-gitbook/main/getting-started/concepts/README.md), [Version Lifecycle](https://raw.githubusercontent.com/elsa-workflows/elsa-gitbook/main/guides/running-workflows/workflow-definition-lifecycle.md)), [MassTransit NuGet-README](https://raw.githubusercontent.com/MassTransit/MassTransit/develop/src/NuGet.README.md), [Wolverine Sagas](https://raw.githubusercontent.com/JasperFx/wolverine/main/docs/guide/durability/sagas.md), NuGet-Metadaten (`api.nuget.org`, Pakete `masstransit`, `elsa`, `wolverinefx`, `temporalio`). MassTransit-Ankündigung: https://masstransit.io/introduction/v9-announcement (Suchauszug; Host am 2026-11-30 nicht erreichbar). Hinweis: Die README im öffentlichen MassTransit-Repository nennt weiterhin Apache 2.0; maßgeblich für v9 ist die Lizenzangabe im NuGet-Paket.

### Beobachtung: Replay-Engines sind intern Event Sourcing

- DTFx sagt es wörtlich: Es „achieves durability through an **event-sourcing** pattern“. [DTFx Replay and Durability](https://raw.githubusercontent.com/Azure/durabletask/main/docs/concepts/replay-and-durability.md)
- Temporal: Die Event History ist „a complete and durable log of everything that has happened“. Nach einem Absturz nutzt der Worker sie „to replay the code and recreate the state“. Passt ein erzeugtes Command nicht zur History, gibt es einen Non-Determinism-Fehler. [Temporal Event History](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/event-history/event-history.mdx)
- **Folgerung (Eigene Einschätzung):** Die Versionierungskosten sind dieselben wie bei Event Sourcing. Nur ist hier der _Code_ das, was zu alten Aufzeichnungen passen muss.

### Was in einem kleinen Ein-Dienst-System dagegen spricht (Eigene Einschätzung)

- Der Prozess ist eher ein Zustandsautomat als eine Schrittfolge. Dafür reicht ein Aggregat mit Status.
- Abfragen und Reihenfolgen über viele Instanzen passen schlecht zu voneinander isolierten Workflows.
- Zwei Quellen der Wahrheit: der Zustand der Engine und die eigene Datenbank.
- Eine weitere Komponente im Betrieb.
- Determinismus-Auflagen und Versionierung laufender Abläufe.
- Die Historie ist technisch, nicht in Fachsprache.

### Wann es passt (Eigene Einschätzung)

- Viele mehrstufige Prozesse über mehrere Systeme.
- Menschliche Freigaben mitten im Ablauf.
- Lange Timer (Tage, Wochen).

## Quellen

Status: **V** = Volltext gelesen am 2026-11-30, **S** = nur Suchauszug der Originalseite, **N** = nicht verifiziert (Grund siehe Quellenvorbehalt).

### Event Sourcing

| Quelle | Stützt | Status |
| --- | --- | --- |
| Martin Fowler, „Event Sourcing“ (2005), https://martinfowler.com/eaaDev/EventSourcing.html | Definition, Complete Rebuild, Temporal Query, Event Replay | V |
| Greg Young, _Versioning in an Event Sourced System_, https://leanpub.com/esversioning | Unveränderlichkeit, Upcasting, Weak Schema | V (drei Kapitel) |
| Microsoft, Azure Architecture Center, „Event Sourcing pattern“, https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing | Append-only-Speicher als maßgebliche Quelle; Kosten und Grenzen | V |
| Marten: [Projektionen](https://raw.githubusercontent.com/JasperFx/marten/master/docs/events/projections/index.md), [Inline](https://raw.githubusercontent.com/JasperFx/marten/master/docs/events/projections/inline.md), [Events Versioning](https://raw.githubusercontent.com/JasperFx/marten/master/docs/events/versioning.md), [LICENSE](https://raw.githubusercontent.com/JasperFx/marten/master/LICENSE) (Seite: https://martendb.io/) | Inline/Async/Live, Versionierung, MIT | V |

### Workflow Engines

| Quelle | Stützt | Status |
| --- | --- | --- |
| Temporal: [Event History](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/event-history/event-history.mdx), [Workflow Definition](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/workflow/workflow-definition.mdx), [Temporal Service](https://raw.githubusercontent.com/temporalio/documentation/main/docs/encyclopedia/temporal-service/temporal-service.mdx), [Versioning .NET](https://raw.githubusercontent.com/temporalio/documentation/main/docs/develop/dotnet/workflows/versioning.mdx), [LICENSE](https://raw.githubusercontent.com/temporalio/temporal/main/LICENSE) (Seite: https://docs.temporal.io/) | Replay, Determinismus, Hosting, Versionierung, MIT | V |
| Durable Task Framework: [README](https://raw.githubusercontent.com/Azure/durabletask/main/README.md), [Replay and Durability](https://raw.githubusercontent.com/Azure/durabletask/main/docs/concepts/replay-and-durability.md), [Deterministic Constraints](https://raw.githubusercontent.com/Azure/durabletask/main/docs/concepts/deterministic-constraints.md), [Versioning](https://raw.githubusercontent.com/Azure/durabletask/main/docs/features/versioning.md) | Event Sourcing intern, Determinismus, Support-Status | V |
| [Durable Task .NET SDK, README](https://raw.githubusercontent.com/microsoft/durabletask-dotnet/main/README.md) | Sidecar/Scheduler, Durable Functions isolated | V |
| [Elsa Workflows, README](https://raw.githubusercontent.com/elsa-workflows/elsa-core/main/README.md) und [LICENSE](https://raw.githubusercontent.com/elsa-workflows/elsa-core/main/LICENSE) | eingebettete Bibliothek, MIT; Persistenz, Bookmarks, Versionen aus der Elsa-Doku (`elsa-gitbook`) | V |
| [Wolverine, Sagas](https://raw.githubusercontent.com/JasperFx/wolverine/main/docs/guide/durability/sagas.md) | Saga als Zustandsdokument | V |
| NuGet-Metadaten `masstransit` 9.3.0 und 8.5.12 (`https://api.nuget.org/v3-flatcontainer/masstransit/9.3.0/masstransit.nuspec`); Ankündigung https://masstransit.io/introduction/v9-announcement | v9 kommerziell, v8 Apache-2.0 | Metadaten V, Ankündigung S (Host nicht erreichbar) |

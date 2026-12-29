# So ist Amber Row aufgebaut: Stack, Tests, Deployment

> [!WARNING] **Sekundärquelle, nur für Menschen.** Diese Seite erklärt, sie bestimmt nichts. Sie stimmte am 29.12.2026 bei Commit [`9f3384c`](https://github.com/florianck/amber-row/tree/9f3384c28c6600da39bc104a33286918a9fe2015) und wird nicht automatisch aktualisiert. Im Zweifel gelten der Code, [`.github/workflows/`](../.github/workflows) und [`docs/adr/`](../docs/adr).

## Der Stack

```mermaid
flowchart LR
  B["Browser / PWA"]
  subgraph Vercel
    CDN["CDN<br/>React-Frontend"]
    API["Container, Frankfurt<br/>ASP.NET Core API"]
  end
  subgraph Neon
    DB[("Postgres")]
    S3[("Object Storage<br/>Fotos")]
  end
  AI["Claude<br/>Autofill"]
  SE["Sentry, EU"]
  B -->|"Seiten, JS, CSS"| CDN
  B -->|"/api"| API
  B -->|"Fotos ansehen"| S3
  API --> DB
  API -->|"Fotos speichern"| S3
  API --> AI
  B -.->|"Fehler"| SE
  API -.->|"Fehler"| SE
```

| Teil | Technik |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind, TanStack Router und Query, Zustand. Als PWA installierbar, offline nur lesen |
| Backend | .NET 10 in vier Schichten: Domain, Application, Infrastructure, Api. Datenbankzugriff mit EF Core |
| Verbindung | Das Backend erzeugt `openapi.json`, daraus entsteht der API-Client des Frontends |
| Fehler | Sentry meldet neue Fehler per E-Mail. Logs liegen nur bei Vercel, etwa eine Stunde lang |

## Was wann läuft

```mermaid
flowchart LR
  C["Commit"] --> H["Pre-commit-Hook<br/>Format, Lint, Regeln"]
  H --> PR["Pull Request"]
  PR --> CI["Pflicht-Checks"]
  PR --> PV["Preview"]
  CI -->|"alle grün"| M["Merge auf main"]
  M --> CI2["CI-Checks noch einmal"]
  CI2 -->|"alle grün"| D["Production-Deploy"]
```

Preview und Checks starten **gleichzeitig**. Eine Preview kann also online sein, obwohl Tests rot sind.

Dazu kommen Läufe nach Zeitplan. GitHub startet sie oft Stunden später als eingetragen.

| Geplant (UTC) | Was |
| --- | --- |
| täglich 02:17 | Datenbank-Backup, verschlüsselt, 30 Tage aufbewahrt |
| täglich 02:23 | Mutationstests über die ganze Logik statt nur über Änderungen |
| täglich 03:43 | Fotos löschen, die zu keiner Flasche gehören |
| täglich 06:23 | Speicherverbrauch bei Vercel prüfen |
| montags 03:17 | CodeQL |
| nur von Hand | Autofill-Eval mit echten Fotos |

## Die Checks im Pull Request

19 Checks sind Pflicht, und der Branch muss auf dem Stand von `main` sein.

| Check | Welche Frage er beantwortet |
| --- | --- |
| Backend | Stimmen Regeln, API, Datenbankzugriff und Architektur? |
| Frontend | Stimmen Logik und Komponenten, Typen und Abhängigkeiten? |
| End-to-End | Funktioniert die App im echten Browser, am Desktop und in Handygröße? |
| Mutationstests | Merken die Tests, wenn man den geänderten Code absichtlich kaputt macht? |
| Menü-Snapshots | Sieht die gedruckte Karte noch gleich aus? |
| Migration | Lässt sich eine leere Datenbank auf den neuesten Stand bringen? |
| Backup-Probe | Lässt sich ein Backup wirklich wiederherstellen? |
| CodeQL | Hat **unser** Code gefährliche Muster, z. B. ungeprüfte Eingaben in SQL? |
| Dependency Review, Image Scan | Haben **fremde** Pakete oder das Docker-Image bekannte Lücken? |
| Repository Gates, Renovate Config, PR-Titel | Sind Repo-Regeln, Konfiguration und Benennung eingehalten? |

## Preview: jeder PR bekommt seine eigene App

```mermaid
flowchart LR
  A["PR geöffnet<br/>oder neuer Commit"] --> N["Eigener Neon-Zweig<br/>Datenbank und Fotos"]
  N --> MI["Datenbank migrieren"]
  MI --> V["Deploy bei Vercel"]
  V --> K["Link als Kommentar<br/>im PR"]
  K -->|"PR geschlossen"| X["Neon-Zweig und<br/>Link gelöscht"]
```

- Der Zweig entsteht beim ersten Deploy als **Kopie der echten Daten** und bleibt bis zum Schließen des PRs. Änderungen in der Preview berühren Production nicht.
- Jede Preview hat 10 Autofills.

## Production-Deploy

Läuft bei jedem Merge auf `main` automatisch. Hochladen und Livegehen sind getrennt: Jeder Upload bekommt eine eigene URL, und die Domain ist nur ein Zeiger auf einen davon.

```mermaid
flowchart LR
  subgraph alt["Besucher sehen die alte Version"]
    U["1. Hochladen"] --> M["2. Datenbank<br/>migrieren"]
  end
  subgraph neu["Besucher sehen die neue Version"]
    S["4. Prüfen"] --> Q["5. Source Maps<br/>zu Sentry"]
  end
  M -->|"3. Domain umschalten"| S
```

- **Upload oder Migration schlägt fehl:** Es wird nicht umgeschaltet, die alte Version bleibt online.
- **Prüfung schlägt fehl:** Die neue Version ist schon live. Der Lauf wird rot und nennt den Rollback-Befehl, ausführen muss man ihn selbst.
- **Migrationen müssen zur alten Version passen**, weil sie währenddessen weiterläuft. Eine Spalte, die sie noch benutzt, darf erst ein späterer Deploy löschen.

## Pakete aktuell halten

Renovate und Dependabot öffnen PRs **nur bei Sicherheitslücken**. Alle anderen Updates, vor allem große Versionssprünge, passieren von Hand.

|  | Dependabot | Renovate |
| --- | --- | --- |
| Herkunft | in GitHub eingebaut | externe App von Mend |
| Stärke | warnt auch bei indirekt eingebundenen Paketen | findet auch Versionen, die in Workflows und Skripten stehen |

Öffnen beide einen PR für dieselbe Lücke, mergt man einen und schließt den anderen.

## Warum es so ist

| Thema | Entscheidung |
| --- | --- |
| Backups, Sentry, Previews | [ADR-0016](../docs/adr/0016-operations-backups-observability-environments.md) |
| Ablauf des Deploys | [ADR-0021](../docs/adr/0021-deploy-pipeline-and-unverified-hosting-assumptions.md) |
| Frontend im CDN, API im Container | [ADR-0027](../docs/adr/0027-frontend-on-vercels-cdn-api-in-the-container.md) |
| Vercel und sein Speicherlimit | [ADR-0029](../docs/adr/0029-stay-on-vercel-with-a-dated-exit.md) |
| Fotos bei Neon | [ADR-0013](../docs/adr/0013-bottle-photos-in-neon-object-storage.md) |

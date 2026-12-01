# Amber Row

Amber Row lets people manage the spirits in their home bar and show them to guests as a menu, on screen or on paper.

## Run it locally

Needs Docker, the .NET 10 SDK and Node 22. Install the pre-commit hook once:

```sh
npm ci
```

Start the local services: Postgres, RustFS with a public-read `photos` bucket, the Anthropic stub, and the database migrations:

```sh
docker compose up --wait --build setup
```

Then run the app with hot reload, the API on <http://localhost:8080> and the PWA on <http://localhost:5173>:

```sh
dotnet watch --project src/AmberRow.Api
npm --prefix src/ClientApp ci && npm --prefix src/ClientApp run dev
```

Or run the production image on <http://localhost:8080> instead:

```sh
docker compose up --wait --build app
```

Sweep the photos no Bottle references and that are older than a day (ADR-0013):

```sh
docker compose run --rm --build app sweep-photos
```

Register the first Owner at `/sign-up` with the bootstrap code `local-bootstrap-code` (set by `AUTH_BOOTSTRAP_CODE` for the image, `Auth:BootstrapCode` in `appsettings.Development.json` for `dotnet watch`).

The Anthropic stub answers with `dev/anthropic-stub/scenarios/<name>.json`, chosen by `ANTHROPIC_STUB_SCENARIO` (default `bottle-recognised`). The host ports are `POSTGRES_PORT`, `PHOTO_STORE_PORT`, `ANTHROPIC_STUB_PORT`, `APP_PORT` and `APP_NEXT_PORT`.

## Test it

```sh
dotnet test --solution AmberRow.slnx    # needs Docker for Testcontainers
npm --prefix src/ClientApp test
npm --prefix src/ClientApp run mutate   # StrykerJS on the feature lines changed since origin/main
tools/mutation/mutate-diff.sh           # Stryker.NET on the Domain and Application files changed since origin/main
docker compose up --wait --build app app-next && npm --prefix src/ClientApp run e2e   # empties the Owners in the compose Postgres; app-next is the next build for the update prompt
npm run gates -- files                  # the repository gates over every tracked file
```

CI compares the Printed Menu page snapshots in `mcr.microsoft.com/dotnet/sdk:10.0.404` only, so approve new ones from that image: run `dotnet test --project tests/AmberRow.Infrastructure.Tests --filter-trait "Rendering=Snapshots"` in it, check each `*.received.png` and rename it to `*.verified.png`.

## Put it online

The owner's setup (tickets #61 to #66) runs in a wizard from a clone of this repository. It needs bash 4, `gh`, `jq`, `curl`, `openssl`, Node.js with `npx` (it runs the Vercel and Neon CLIs at the versions it was checked against), Docker and `age`; each section names what is missing. It keeps only non-secret values and results, in `~/.local/state/amber-row/`; secrets go straight into GitHub or Vercel.

```sh
tools/setup-wizard/setup-wizard.sh            # every section in order; finished ones are skipped
tools/setup-wizard/setup-wizard.sh --list     # the sections and their tickets
tools/setup-wizard/setup-wizard.sh production # one section again
tools/setup-wizard/setup-wizard.sh --status   # every check's result and the tickets you can close
```

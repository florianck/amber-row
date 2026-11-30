# Restore a backup

Restores one nightly backup (ADR-0016) into a fresh database on a new Neon branch, for the rehearsal and for a real recovery. Run it from a clone of this repository after `npm ci`, with Docker, `age`, `gh` (signed in) and `neonctl` (with `neonctl set-context --project-id <project>`). The age private key stays on your machine; never put it into GitHub.

1. Pick the backup: Actions → "Nightly backup" → a green run. Its run id is the number at the end of the run's URL. Backups are kept for 30 days.
2. Create a branch and replace its copy of the database with an empty one of the same name and owner as production's (`amberrow` and its role below):

   ```sh
   neonctl branches create --name restore-2026-11-30
   neonctl databases delete amberrow --branch restore-2026-11-30
   neonctl databases create --name amberrow --owner-name <role> --branch restore-2026-11-30
   ```

3. Restore. The command downloads the run's `database-backup` artifact, decrypts it with your key, refuses a database that already has tables, restores, and prints the row count of every table:

   ```sh
   export DATABASE_CONNECTION_STRING="$(neonctl connection-string restore-2026-11-30 --database-name amberrow --role-name <role>)"
   npm run backup -- restore --run <run id> --identity <path to your age key file>
   ```

4. Compare with production. Rows written after the backup explain any difference:

   ```sh
   DATABASE_CONNECTION_STRING="$(neonctl connection-string <production branch> --database-name amberrow --role-name <role>)" npm run backup -- row-counts
   ```

5. After a rehearsal, delete the branch: `neonctl branches delete restore-2026-11-30`.

## Recovering production

After steps 1 to 4, point production at the restored branch: set `NEON_DIRECT_CONNECTION_STRING` in the `production` GitHub environment to the branch's direct endpoint and `ConnectionStrings__AmberRow` in Vercel Production to its pooled endpoint (`neonctl connection-string --pooled`), both in the Npgsql form `tools/deploy/production-settings.json` shows, then re-run the newest CI run on `main` so the deploy job deploys with them. Photos are not in the backup: the bucket keeps its photos, and the next sweep deletes those the restored database does not reference.

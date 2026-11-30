import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { postgresEnvironment } from "../src/postgresConnection.ts";

describe("the connection the Postgres tools use", () => {
  test("comes from the Npgsql connection string the app and the deploy use", () => {
    assert.deepEqual(
      postgresEnvironment(
        `Host=ep-x.eu-central-1.aws.neon.tech;Port=5433;Database=amberrow;Username=owner;Password="p@ss;w=""rd";SSL Mode=Require`,
      ),
      {
        PGHOST: "ep-x.eu-central-1.aws.neon.tech",
        PGPORT: "5433",
        PGDATABASE: "amberrow",
        PGUSER: "owner",
        PGPASSWORD: 'p@ss;w="rd',
        PGSSLMODE: "require",
      },
    );
  });

  test("accepts the other Npgsql key names and turns GSS encryption off when asked", () => {
    assert.deepEqual(postgresEnvironment("server=localhost; user id=amberrow; password=secret; database=x; GSS Encryption Mode=Disable"), {
      PGHOST: "localhost",
      PGUSER: "amberrow",
      PGPASSWORD: "secret",
      PGDATABASE: "x",
      PGGSSENCMODE: "disable",
    });
  });

  test("comes from the postgresql:// URL Neon's console shows", () => {
    assert.deepEqual(
      postgresEnvironment("postgresql://owner:p%40ss@ep-x-123.eu-central-1.aws.neon.tech/amberrow?sslmode=require&channel_binding=require"),
      {
        PGHOST: "ep-x-123.eu-central-1.aws.neon.tech",
        PGDATABASE: "amberrow",
        PGUSER: "owner",
        PGPASSWORD: "p@ss",
        PGSSLMODE: "require",
        PGCHANNELBINDING: "require",
      },
    );
  });

  test("refuses a setting it cannot pass on, naming only the key", () => {
    assert.throws(
      () => postgresEnvironment("Host=x;Password=secret;Pooling=false"),
      (error: Error) => {
        assert.match(error.message, /Pooling/);
        assert.doesNotMatch(error.message, /secret/);
        return true;
      },
    );
  });
});

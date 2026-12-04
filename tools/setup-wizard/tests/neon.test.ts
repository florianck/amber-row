import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { withServer } from "./server.ts";
import { commandLine, newHome, runWizard } from "./wizard.ts";

const apiKey = "neon-api-key-never-shown";

describe("Neon connection strings", () => {
  test("turns a Neon connection URI into the Npgsql form the app and the deploy read", async () => {
    const run = await runWizard(
      "printf '%s' 'postgresql://amberrow_owner:npg%2Fsecret@ep-cool-1-pooler.eu-central-1.aws.neon.tech/amberrow?sslmode=require&channel_binding=require' | npgsql_from_uri",
    );

    assert.equal(
      run.stdout,
      "Host=ep-cool-1-pooler.eu-central-1.aws.neon.tech;Database=amberrow;Username=amberrow_owner;Password=npg/secret;SSL Mode=Require;Channel Binding=Require",
    );
  });

  test("quotes a password with a semicolon", async () => {
    const run = await runWizard("printf '%s' 'postgresql://owner:a%3Bb@ep-x.eu-central-1.aws.neon.tech/amberrow' | npgsql_from_uri");

    assert.equal(run.stdout, 'Host=ep-x.eu-central-1.aws.neon.tech;Database=amberrow;Username=owner;Password="a;b"');
  });
});

describe("Neon API", () => {
  test("sends the API key as a header that never shows up in the command line", async () => {
    await withServer(
      (_request, response) => response.end('{"enabled":true}'),
      async (baseUrl, received) => {
        const run = await runWizard('curl() { printf "%s\\n" "$@" >> "$HOME/curl-arguments"; command curl "$@"; }; neon_api GET /projects/p-1/branches/br-1/storage; grep -c "$NEON_API_KEY" "$HOME/curl-arguments" || true', {
          env: { NEON_API_URL: baseUrl, NEON_API_KEY: apiKey },
        });

        assert.equal(received[0]?.headers.authorization, `Bearer ${apiKey}`);
        assert.equal(received[0]?.url, "/projects/p-1/branches/br-1/storage");
        assert.match(run.stdout, /^\{"enabled":true\}\n0\n$/u);
      },
    );
  });

  test("fails on an error answer and names the request", async () => {
    await withServer(
      (_request, response) => {
        response.statusCode = 404;
        response.end('{"code":"STORAGE_NOT_ENABLED","reason":"region_unavailable"}');
      },
      async (baseUrl) => {
        const run = await runWizard("neon_api GET /projects/p-1/branches/br-1/storage", { env: { NEON_API_URL: baseUrl, NEON_API_KEY: apiKey } });

        assert.notEqual(run.status, 0);
        assert.match(run.stderr, /GET \/projects\/p-1\/branches\/br-1\/storage/u);
        assert.match(run.stderr + run.stdout, /region_unavailable/u);
      },
    );
  });
});

describe("photo bucket CORS", () => {
  test("allows GET from the production origin and every preview origin", async () => {
    const run = await runWizard("cors_configuration https://amber-row.vercel.app 'https://amber-row-pr-*.vercel.app'");

    assert.equal(
      run.stdout,
      "<CORSConfiguration><CORSRule>" +
        "<AllowedOrigin>https://amber-row.vercel.app</AllowedOrigin><AllowedOrigin>https://amber-row-pr-*.vercel.app</AllowedOrigin>" +
        "<AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader><MaxAgeSeconds>86400</MaxAgeSeconds>" +
        "</CORSRule></CORSConfiguration>",
    );
  });

  test("puts the rule signed with the bucket key read from stdin", async () => {
    await withServer(
      (_request, response) => response.end(),
      async (baseUrl, received) => {
        const run = await runWizard(
          `printf '%s\\n%s' access-key secret-key-never-shown | put_bucket_cors "${baseUrl}" photos eu-central-1 https://amber-row.vercel.app`,
        );

        assert.equal(run.status, 0);
        assert.equal(received[0]?.method, "PUT");
        assert.equal(received[0]?.url, "/photos?cors");
        assert.match(String(received[0]?.headers.authorization), /^AWS4-HMAC-SHA256 Credential=access-key\/\d{8}\/eu-central-1\/s3\/aws4_request/u);
        assert.ok(received[0]?.headers["content-md5"]);
        assert.match(received[0]?.body ?? "", /<AllowedOrigin>https:\/\/amber-row.vercel.app<\/AllowedOrigin>/u);
        assert.doesNotMatch(run.stdout + run.stderr, /secret-key-never-shown/u);
      },
    );
  });

  test("shows why the storage refused the rule, without the secret key", async () => {
    await withServer(
      (_request, response) => {
        response.statusCode = 403;
        response.end("<Error><Code>AccessDenied</Code><Message>Access Denied.</Message></Error>");
      },
      async (baseUrl) => {
        const run = await runWizard(
          `printf '%s\\n%s' access-key secret-key-never-shown | put_bucket_cors "${baseUrl}" photos eu-central-1 https://amber-row.vercel.app`,
        );

        assert.notEqual(run.status, 0);
        assert.match(run.stderr, /CORS on the bucket photos failed: .*AccessDenied/u);
        assert.doesNotMatch(run.stdout + run.stderr, /secret-key-never-shown/u);
      },
    );
  });

  test("a preflight from an allowed origin passes", async () => {
    await withServer(
      (request, response) => {
        if (request.method === "OPTIONS" && request.headers.origin === "https://amber-row.vercel.app") {
          response.setHeader("Access-Control-Allow-Origin", "https://amber-row.vercel.app");
        }
        response.end();
      },
      async (baseUrl, received) => {
        const allowed = await runWizard(`cors_allows "${baseUrl}/photos/cors-check" https://amber-row.vercel.app`);
        const refused = await runWizard(`cors_allows "${baseUrl}/photos/cors-check" https://elsewhere.example`);

        assert.equal(allowed.status, 0);
        assert.notEqual(refused.status, 0);
        assert.equal(received[0]?.headers["access-control-request-method"], "GET");
      },
    );
  });
});

describe("photo bucket keys", () => {
  test("revokes every earlier production key of the bucket once the new one is in use, and nothing else", async () => {
    await withServer(
      (request, response) => {
        response.statusCode = request.method === "DELETE" ? 204 : 200;
        response.end(
          request.method === "GET"
            ? JSON.stringify({
                credentials: [
                  { token_id: "nak_old", name: "amber-row-production", branch_id: "br-main" },
                  { token_id: "nak_new", name: "amber-row-production", branch_id: "br-main" },
                  { token_id: "nak_revoked", name: "amber-row-production", branch_id: "br-main", revoked_at: "2026-11-01T00:00:00Z" },
                  { token_id: "nak_preview", name: "amber-row-preview", branch_id: "br-main" },
                ],
              })
            : "",
        );
      },
      async (baseUrl, received) => {
        const home = newHome();
        await runWizard("remember NEON_PROJECT_ID p-1; remember NEON_PRODUCTION_BRANCH_ID br-main; remember PHOTO_STORE_KEY_ID nak_new", { home });

        const run = await runWizard("load_sections; revoke_superseded_photo_keys", { home, env: { NEON_API_URL: baseUrl, NEON_API_KEY: apiKey } });

        assert.equal(run.status, 0, run.stderr);
        assert.deepEqual(
          received.map(({ method, url }) => `${method} ${url}`),
          ["GET /projects/p-1/branches/br-main/credentials", "DELETE /projects/p-1/branches/br-main/credentials/nak_old"],
        );
      },
    );
  });
});

describe("Neon API key for previews", () => {
  const key = "napi_project_scoped_never_shown";

  test("creates a key that reaches only the project, hands it to GitHub on stdin and revokes the one it replaces", async () => {
    const home = newHome();
    await runWizard("remember NEON_PROJECT_ID p-1", { home });

    const run = await runWizard("load_sections; put_preview_neon_api_key", {
      home,
      replies: [
        { command: "neonctl projects get p-1 --output json", stdout: { id: "p-1", org_id: "org-1" } },
        {
          command: "neonctl api-keys list --org-id org-1 --output json",
          stdout: [
            { id: 11, name: "amber-row-previews", project_id: "p-1" },
            { id: 12, name: "someone-else" },
          ],
        },
        { command: "neonctl api-keys create", stdout: { id: 13, key, name: "amber-row-previews", project_id: "p-1" } },
      ],
    });

    assert.equal(run.status, 0, run.stderr);
    assert.deepEqual(
      run.calls.map((call) => [commandLine(call), call.stdin]),
      [
        ["neonctl projects get p-1 --output json", ""],
        ["neonctl api-keys list --org-id org-1 --output json", ""],
        ["neonctl api-keys create --name amber-row-previews --project-id p-1 --output json", ""],
        ["gh secret set NEON_API_KEY --env preview --repo florianck/amber-row", key],
        ["neonctl api-keys revoke 11 --org-id org-1", ""],
      ],
    );
    assert.doesNotMatch(run.stdout + run.stderr, new RegExp(key, "u"));
  });
});

describe("Neon organization", () => {
  const organizations = (orgs: { id: string; name: string }[]) => (_request: unknown, response: { end: (body: string) => void }) =>
    response.end(JSON.stringify({ organizations: orgs }));

  test("takes the only organization of the account and remembers it", async () => {
    await withServer(organizations([{ id: "org-only", name: "Mine" }]), async (baseUrl, received) => {
      const home = newHome();
      const run = await runWizard("neon_org_id; recall NEON_ORG_ID", { home, env: { NEON_API_URL: baseUrl, NEON_API_KEY: apiKey } });

      assert.equal(run.status, 0, run.stderr);
      assert.equal(received[0]?.url, "/users/me/organizations");
      assert.equal(run.stdout, "org-only\norg-only");
    });
  });

  test("asks which organization when the account has several, without putting the question on stdout", async () => {
    await withServer(
      organizations([
        { id: "org-a", name: "First" },
        { id: "org-b", name: "Second" },
      ]),
      async (baseUrl) => {
        const run = await runWizard("org=$(neon_org_id); printf '%s' \"$org\"", {
          input: "3\n2\n",
          env: { NEON_API_URL: baseUrl, NEON_API_KEY: apiKey },
        });

        assert.equal(run.status, 0, run.stderr);
        assert.equal(run.stdout, "org-b");
        assert.match(run.stderr, /2\. Second \(org-b\)/u);
      },
    );
  });

  test("asks Neon no more once an organization is remembered", async () => {
    const home = newHome();
    await runWizard("remember NEON_ORG_ID org-kept", { home });

    const run = await runWizard("neon_org_id", { home, env: { NEON_API_URL: "http://127.0.0.1:9", NEON_API_KEY: apiKey } });

    assert.equal(run.stdout, "org-kept\n");
  });

  test("creates the production project in the organization", async () => {
    const home = newHome();
    await runWizard("remember VERCEL_PROJECT_NAME amber-row; remember NEON_ORG_ID org-1", { home });

    const run = await runWizard("load_sections; _production_neon_project", {
      home,
      replies: [
        { command: "neonctl projects create", stdout: { project: { id: "p-1" } } },
        { command: "neonctl projects get p-1 --output json", stdout: { id: "p-1", region_id: "aws-eu-central-1" } },
        { command: "neonctl branches list", stdout: [{ id: "br-1", name: "main", default: true }] },
        { command: "neonctl databases list", stdout: [{ name: "amberrow" }] },
      ],
    });

    assert.equal(run.status, 0, run.stderr);
    assert.equal(
      commandLine(run.calls[0]!),
      "neonctl projects create --name amber-row --region-id aws-eu-central-1 --org-id org-1 --no-secrets --output json",
    );
  });
});

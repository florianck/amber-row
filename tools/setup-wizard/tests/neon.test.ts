import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { withServer } from "./server.ts";
import { runWizard } from "./wizard.ts";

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

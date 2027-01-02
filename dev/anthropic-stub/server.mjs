import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { answerLookup, releaseHeldLookups } from "./lookup.mjs";

const port = Number(process.env.PORT ?? 4010);
const defaultScenario = process.env.ANTHROPIC_STUB_SCENARIO ?? "bottle-recognised";
const scenarioName = /^[a-z-]+$/u;

let scenario = defaultScenario;
let lastRequest = null;
let requestCount = 0;

async function answerOf(name) {
  return JSON.parse(await readFile(new URL(`./scenarios/${name}.json`, import.meta.url), "utf8"));
}

function bodyOf(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function json(response, status, body) {
  response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

async function answer(request, response) {
  lastRequest = { headers: request.headers, body: JSON.parse(await bodyOf(request)) };
  requestCount += 1;
  const { status, body, hang, lookup } = await answerOf(scenario);
  const streams = lastRequest.body.stream === true;
  if (streams && lookup) {
    await answerLookup(response, lookup, lastRequest.body);
    return;
  }
  if (!streams && lookup !== undefined) {
    const label = await answerOf("label-only");
    json(response, label.status, label.body);
    return;
  }
  if (hang === true) {
    return;
  }
  json(response, status, body);
}

async function choose(request, response) {
  const { scenario: chosen } = JSON.parse(await bodyOf(request));
  if (typeof chosen !== "string" || !scenarioName.test(chosen)) {
    json(response, 400, { error: "scenario must be a scenario file's name" });
    return;
  }
  await answerOf(chosen);
  scenario = chosen;
  json(response, 200, { scenario });
}

function reset(response) {
  releaseHeldLookups();
  scenario = defaultScenario;
  lastRequest = null;
  requestCount = 0;
  json(response, 200, { scenario });
}

function showLastRequest(response) {
  if (lastRequest === null) {
    response.writeHead(404).end();
  } else {
    json(response, 200, lastRequest);
  }
}

async function route(request, response) {
  switch (`${request.method} ${request.url}`) {
    case "GET /health":
      response.writeHead(200).end();
      return;
    case "POST /v1/messages":
      await answer(request, response);
      return;
    case "PUT /stub/scenario":
      await choose(request, response);
      return;
    case "DELETE /stub/scenario":
      reset(response);
      return;
    case "PUT /stub/release":
      releaseHeldLookups();
      json(response, 200, { released: true });
      return;
    case "GET /stub/last-request":
      showLastRequest(response);
      return;
    case "GET /stub/request-count":
      response.writeHead(200, { "content-type": "text/plain" }).end(String(requestCount));
      return;
    default:
      response.writeHead(404).end();
  }
}

const server = createServer((request, response) => {
  route(request, response).catch((error) => {
    console.error(error.message);
    json(response, 500, { error: "stub failure" });
  });
});

server.listen(port, () => console.log(`Anthropic stub answers "${defaultScenario}" on port ${port}`));
process.on("SIGTERM", () => {
  server.closeAllConnections();
  server.close();
});

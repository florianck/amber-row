import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const port = Number(process.env.PORT ?? 4010);
const defaultScenario = process.env.ANTHROPIC_STUB_SCENARIO ?? "bottle-recognised";
const scenarioName = /^[a-z-]+$/u;

let scenario = defaultScenario;
let lastRequest = null;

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
  const { status, body, hang } = await answerOf(scenario);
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

const routes = new Map(Object.entries({
  "GET /health": (_, response) => response.writeHead(200).end(),
  "POST /v1/messages": answer,
  "PUT /stub/scenario": choose,
  "DELETE /stub/scenario": (_, response) => {
    scenario = defaultScenario;
    lastRequest = null;
    json(response, 200, { scenario });
  },
  "GET /stub/last-request": (_, response) =>
    lastRequest === null ? response.writeHead(404).end() : json(response, 200, lastRequest),
}));

const server = createServer((request, response) => {
  const route = routes.get(`${request.method} ${request.url}`);
  if (route === undefined) {
    response.writeHead(404).end();
    return;
  }
  Promise.resolve(route(request, response)).catch((error) => {
    console.error(error.message);
    json(response, 500, { error: "stub failure" });
  });
});

server.listen(port, () => console.log(`Anthropic stub answers "${defaultScenario}" on port ${port}`));
process.on("SIGTERM", () => {
  server.closeAllConnections();
  server.close();
});

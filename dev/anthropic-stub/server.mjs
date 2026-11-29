import { readFile } from "node:fs/promises";
import { createServer } from "node:http";

const port = Number(process.env.PORT ?? 4010);
const scenario = process.env.ANTHROPIC_STUB_SCENARIO ?? "bottle-recognised";
const scenarioFile = new URL(`./scenarios/${scenario}.json`, import.meta.url);

const { status, body } = JSON.parse(await readFile(scenarioFile, "utf8"));

const server = createServer((request, response) => {
  if (request.method === "GET" && request.url === "/health") {
    response.writeHead(200).end();
    return;
  }
  if (request.method === "POST" && request.url === "/v1/messages") {
    request.resume();
    request.on("end", () => {
      response.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    });
    return;
  }
  response.writeHead(404).end();
});

server.listen(port, () => console.log(`Anthropic stub answers "${scenario}" on port ${port}`));
process.on("SIGTERM", () => server.close());

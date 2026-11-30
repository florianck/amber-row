import { type IncomingMessage, createServer, request } from "node:http";
import { test as base } from "./test";

export const currentVersion = process.env.BUILD_VERSION ?? "local";

export const nextBuild = {
  url: process.env.E2E_NEXT_BASE_URL ?? "http://localhost:8081",
  version: process.env.NEXT_BUILD_VERSION ?? "next",
};

// [DEBUG-sw54]
export const debugSw54: string[] = [];
const sw54 = (line: string) => debugSw54.push(`[DEBUG-sw54] ${line}`);
const sw54Request = (incoming: IncomingMessage, [target, started]: [string, number], outcome: string) =>
  sw54(
    `${new Date(started).toISOString()} proxy ${incoming.method ?? ""} ${incoming.url ?? ""} -> ${target} ${outcome} sw=${String(incoming.headers["service-worker"])} cc=${String(incoming.headers["cache-control"])} +${String(Date.now() - started)}ms`,
  );

interface Deployment {
  url: string;
  deploy: (build: { url: string }) => void;
}

async function startDeployment(currentUrl: string): Promise<{ deployment: Deployment; stop: () => Promise<void> }> {
  let deployed = new URL(currentUrl);
  const server = createServer((incoming, outgoing) => {
    const started = Date.now();
    const target = deployed.port;
    const upstream = request(
      {
        hostname: deployed.hostname,
        port: deployed.port,
        path: incoming.url,
        method: incoming.method,
        headers: { ...incoming.headers, host: deployed.host },
      },
      (answer) => {
        sw54Request(incoming, [target, started], String(answer.statusCode));
        outgoing.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(outgoing);
      },
    );
    upstream.on("error", (error) => {
      sw54Request(incoming, [target, started], `ERROR ${error.message}`);
      outgoing.destroy();
    });
    incoming.pipe(upstream);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The deployment proxy has no TCP port.");
  }
  return {
    deployment: {
      url: `http://127.0.0.1:${address.port}`,
      deploy: (build) => {
        deployed = new URL(build.url);
      },
    },
    stop: () =>
      new Promise((resolve) => {
        server.closeAllConnections();
        server.close(() => {
          resolve();
        });
      }),
  };
}

export const test = base.extend<{ deployment: Deployment }>({
  deployment: async ({ baseURL }, provide) => {
    const { deployment, stop } = await startDeployment(baseURL ?? "");
    await provide(deployment);
    await stop();
  },
});

export { expect } from "./test";

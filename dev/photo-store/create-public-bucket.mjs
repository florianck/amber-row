import { createHash, createHmac } from "node:crypto";

const endpoint = new URL(process.env.PHOTO_STORE_ENDPOINT ?? "http://localhost:9000");
const bucket = process.env.PHOTO_STORE_BUCKET ?? "photos";
const accessKey = process.env.PHOTO_STORE_ACCESS_KEY ?? "amberrow";
const secretKey = process.env.PHOTO_STORE_SECRET_KEY ?? "amberrow-secret";
const region = "us-east-1";

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const hmac = (key, data) => createHmac("sha256", key).update(data).digest();

// AWS Signature Version 4, which every S3-compatible store requires: https://docs.aws.amazon.com/AmazonS3/latest/API/sig-v4-header-based-auth.html
async function s3Put(query, body, extraHeaders = {}) {
  const amzDate = new Date().toISOString().replaceAll(/[-:]|\.\d{3}/g, "");
  const date = amzDate.slice(0, 8);
  const payloadHash = sha256(body);
  const path = `/${bucket}`;
  const headers = { ...extraHeaders, host: endpoint.host, "x-amz-content-sha256": payloadHash, "x-amz-date": amzDate };
  const signedHeaders = Object.keys(headers).join(";");
  const canonicalHeaders = Object.entries(headers)
    .map(([name, value]) => `${name}:${value}\n`)
    .join("");
  const canonicalRequest = ["PUT", path, query, canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${date}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonicalRequest)].join("\n");
  const signingKey = ["s3", "aws4_request"].reduce(hmac, hmac(hmac(`AWS4${secretKey}`, date), region));
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");

  return fetch(new URL(`${path}${query === "" ? "" : `?${query}`}`, endpoint), {
    method: "PUT",
    headers: {
      ...headers,
      authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    },
    body,
  });
}

async function expectOk(response, action, tolerated = []) {
  if (response.ok) return;
  const text = await response.text();
  if (tolerated.some((code) => text.includes(`<Code>${code}</Code>`))) return;
  throw new Error(`${action} failed with ${response.status}: ${text}`);
}

await expectOk(await s3Put("", ""), `Creating bucket "${bucket}"`, ["BucketAlreadyOwnedByYou", "BucketAlreadyExists"]);

const publicRead = JSON.stringify({
  Version: "2012-10-17",
  Statement: [
    { Effect: "Allow", Principal: { AWS: ["*"] }, Action: ["s3:GetObject"], Resource: [`arn:aws:s3:::${bucket}/*`] },
  ],
});
await expectOk(await s3Put("policy=", publicRead), `Making bucket "${bucket}" public-read`);

const corsOrigins = (process.env.PHOTO_STORE_CORS_ORIGINS ?? "http://localhost:*,http://127.0.0.1:*").split(",");
const cors = [
  "<CORSConfiguration><CORSRule>",
  ...corsOrigins.map((origin) => `<AllowedOrigin>${origin.trim()}</AllowedOrigin>`),
  "<AllowedMethod>GET</AllowedMethod><AllowedMethod>HEAD</AllowedMethod><AllowedHeader>*</AllowedHeader>",
  "<MaxAgeSeconds>86400</MaxAgeSeconds>",
  "</CORSRule></CORSConfiguration>",
].join("");
await expectOk(
  await s3Put("cors=", cors, { "content-md5": createHash("md5").update(cors).digest("base64") }),
  `Allowing ${corsOrigins.join(", ")} to read bucket "${bucket}" with CORS`,
);

console.log(`Bucket "${bucket}" at ${endpoint.origin} is public-read, with CORS for ${corsOrigins.join(", ")}.`);

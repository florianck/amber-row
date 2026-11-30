import { callApiForResponse } from "./appError";

// Long enough for the browser to start saving the file before its address is revoked.
const keepAddressFor = 60_000;

export async function downloadFile(request: Promise<Response>): Promise<void> {
  const response = await callApiForResponse(request);
  const file = new File([await response.arrayBuffer()], fileNameOf(response), {
    type: response.headers.get("Content-Type") ?? "",
  });
  const address = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = address;
  link.download = file.name;
  link.click();
  globalThis.setTimeout(() => {
    URL.revokeObjectURL(address);
  }, keepAddressFor);
}

// RFC 6266: ASP.NET Core sends the UTF-8 name as filename* (RFC 8187) beside an ASCII-only filename.
function fileNameOf(response: Response): string {
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const encoded = /filename\*=UTF-8''(?<name>[^;]+)/iu.exec(disposition)?.groups?.["name"];
  if (encoded !== undefined) {
    return decodeURIComponent(encoded);
  }
  return /filename="?(?<name>[^";]+)"?/iu.exec(disposition)?.groups?.["name"] ?? "";
}

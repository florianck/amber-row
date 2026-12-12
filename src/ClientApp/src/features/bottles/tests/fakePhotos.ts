import { HttpResponse, http } from "msw";
import { onTestFinished, vi } from "vitest";

export interface Encoded {
  width: number;
  height: number;
  quality: number | undefined;
  type: string | undefined;
}

interface FakePhotoDecoding {
  width?: number;
  height?: number;
  jpegSizes?: number[];
  readable?: boolean;
}

const megabyte = 1_000_000;

function fakeObjectUrls(previews: Blob[], released: string[]) {
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      previews.push(blob);
      return `blob:preview-${String(previews.length)}`;
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: (address: string) => {
      released.push(address);
    },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });
}

export function fakeBrowserPhotos({
  width = 4000,
  height = 3000,
  jpegSizes = [800_000],
  readable = true,
}: FakePhotoDecoding = {}) {
  const encoded: Encoded[] = [];
  const previews: Blob[] = [];
  const closed: string[] = [];
  const released: string[] = [];
  fakeObjectUrls(previews, released);
  vi.stubGlobal(
    "createImageBitmap",
    vi.fn<() => Promise<unknown>>(() =>
      readable
        ? Promise.resolve({ width, height, close: () => closed.push("bitmap") })
        : Promise.reject(new DOMException("The source image cannot be decoded.", "InvalidStateError")),
    ),
  );
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      readonly width: number;
      readonly height: number;

      constructor(canvasWidth: number, canvasHeight: number) {
        this.width = canvasWidth;
        this.height = canvasHeight;
      }

      getContext() {
        return { drawImage: vi.fn<() => void>(), setTransform: vi.fn<() => void>() };
      }

      convertToBlob(options: { type?: string; quality?: number } = {}) {
        const size = jpegSizes[encoded.length] ?? jpegSizes.at(-1) ?? megabyte;
        encoded.push({ width: this.width, height: this.height, quality: options.quality, type: options.type });
        return Promise.resolve(new Blob([new Uint8Array(size)], { type: options.type ?? "image/png" }));
      }
    },
  );
  return { encoded, previews, closed, released };
}

export const aPhoto = (name = "metaxa.jpg") =>
  new File([new Uint8Array([0xff, 0xd8, 0xff])], name, { type: "image/jpeg" });

const nothing = () => {};

export function deferred() {
  let settle: () => void = nothing;
  const promise = new Promise<void>((resolve) => {
    settle = resolve;
  });
  return {
    promise,
    resolve: () => {
      settle();
    },
  };
}

export const firstPhotoSize = 800_000;

async function isTheFirstPhoto(request: Request) {
  const upload = (await request.formData()).get("photo");
  return upload !== null && typeof upload !== "string" && upload.size === firstPhotoSize;
}

export function racingUploads(firstAnswer: () => Response, secondAnswer: () => Response) {
  const first = deferred();
  const handler = http.post("*/api/photos", async ({ request }) => {
    if (await isTheFirstPhoto(request)) {
      await first.promise;
      return firstAnswer();
    }
    return secondAnswer();
  });
  return { handler, answerTheFirst: first.resolve };
}

export const storedAs = (key: string) => () => HttpResponse.json({ key }, { status: 201 });

export const refusedAs = (code: string) => () =>
  HttpResponse.json({ status: 400, code }, { status: 400, headers: { "Content-Type": "application/problem+json" } });

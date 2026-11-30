import { onTestFinished, vi } from "vitest";

export function watchSavedFiles() {
  const saved: { name: string; address: string }[] = [];
  const files = new Map<string, Blob>();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: (blob: Blob) => {
      const address = `blob:file-${String(files.size + 1)}`;
      files.set(address, blob);
      return address;
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: (address: string) => files.delete(address),
  });
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function save(
    this: HTMLAnchorElement,
  ) {
    saved.push({ name: this.download, address: this.href });
  });
  onTestFinished(() => {
    click.mockRestore();
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
  });
  return { saved, files };
}
